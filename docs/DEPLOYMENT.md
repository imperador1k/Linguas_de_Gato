# Deployment and owner sign-in

Línguas de Gato has exactly one user: its owner. This page explains how sign-in works, how to set it up locally and on Vercel, and what it does and does not protect.

## 1. What sign-in protects

| Protected by sign-in | Not protected by sign-in |
| --- | --- |
| Every `/api/*` route except `GET /api/health` and the three `/api/auth/*` routes. Without a valid session they answer `401 UNAUTHORIZED`, checked on the server before the request body is read. This is what keeps strangers from spending your Groq quota. | **The static client** (HTML, JavaScript, CSS, vocabulary packs). On Vercel it is served as public files: anyone with the URL can download them, although the app shows only the sign-in screen. It contains no secrets. Use Vercel Authentication (§6) to hide it too. |
| | **Your learning data.** It lives in this browser's IndexedDB, unencrypted and not synced. Signing in does not load it from anywhere and signing out does not delete it. Anyone who can use your browser profile can read it; backups (Settings & data) are plain JSON files. |

`Sec-Fetch-Site`, `Origin` and the `X-LDG-Client` header are checked on every state-changing request as CSRF and DNS-rebinding defences. They are **not** authentication.

## 2. How it works

- **Credential.** One password, stored only as a scrypt hash (`N = 2^17, r = 8, p = 1`, 16-byte salt) in `OWNER_PASSWORD_HASH`. The plain password is never stored, logged or sent anywhere but the login request. scrypt is built into Node; Argon2id is not available in Node 22 without a native dependency.
- **Session.** A stateless token, `v1.<payload>.<HMAC-SHA256>`, with a hard expiry (`SESSION_TTL_HOURS`, default 168 = 7 days). The signing key is derived from `SESSION_SECRET` *and* the password hash, so changing either one signs out every session. Nothing is kept in memory or in a database, so sessions survive restarts and work across serverless instances.
- **Cookie.** `HttpOnly`, `SameSite=Strict`, `Path=/`. On Vercel it is `__Host-ldg_session` with `Secure`; locally (plain `http://127.0.0.1`) it is `ldg_session` without `Secure`, because browsers drop Secure cookies on http.
- **Login throttle.** At most 5 failed attempts per client address and 30 in total per 15 minutes, and at most 2 password checks at a time; beyond that `429` with `Retry-After`. On Vercel the client address comes from `x-vercel-forwarded-for`, which the platform sets.
  - **Limitation:** these counters live in one server process. On Vercel each function instance has its own, and a cold start resets them, so they slow down guessing but are **not a global limit**. A strong password (§3) is the real protection; a Vercel Firewall rule (§6) adds a platform-wide limit.
- **Fail closed.** If `OWNER_PASSWORD_HASH` and `SESSION_SECRET` are both missing, the server starts but sign-in is disabled and private routes answer `503 AUTH_NOT_CONFIGURED`. If only one is set, or the hash is malformed, the server refuses to start and names the variable (never its value).
- **Errors.** A wrong password gets the same message whatever was wrong. A failed sign-in is logged as one line without the password or the client address (Fastify's usual per-request lines still record the method, URL and connection address, never headers or cookies). Session tokens and passwords never appear in logs or API responses.

## 3. Generating the credential

Choose a long passphrase you don't use anywhere else (at least 12 characters; four or five random words is better). Never write it in a file, in the code or in a chat.

### Locally

```bash
npm run auth:setup
```

It asks for the password twice in the terminal (input hidden), then writes `OWNER_PASSWORD_HASH` to `apps/server/.env`, plus a random `SESSION_SECRET` if there isn't a good one yet. Restart the server. Run it again to change the password; all existing sessions end.

### For Vercel

```bash
npm run auth:setup -- --print
```

Same prompt, but it writes nothing: it prints the two lines to copy into Vercel. Generate a **separate run for Preview** so that a preview session token is never valid on Production.

The command refuses to run when its input is piped, so the password can't end up in shell history or scripts.

## 4. Vercel environment variables

Set these in *Project → Settings → Environment Variables*. Mark the credential and key as **Sensitive**.

| Variable | Production | Preview | Notes |
| --- | --- | --- | --- |
| `OWNER_PASSWORD_HASH` | required | required | From `npm run auth:setup -- --print`. Not a secret on its own, but keep it private: it allows offline guessing. |
| `SESSION_SECRET` | required | required | At least 32 characters; use a different value per environment. Changing it signs everyone out. |
| `SESSION_TTL_HOURS` | optional | optional | 1–720, default 168. |
| `GROQ_API_KEY` | required for AI features | optional | Server-side only. Without it the AI features report "not configured". |
| `GROQ_CHAT_MODEL`, `GROQ_CHAT_RESPONSE_FORMAT`, `GROQ_REASONING_EFFORT`, `ASSESSMENT_TIMEOUT_SECONDS`, `TRANSCRIPTION_TIMEOUT_SECONDS` | optional | optional | Same meaning as locally (README). Keep both timeouts under the function's maximum duration. |
| `TRANSCRIPTION_MAX_UPLOAD_MB` | optional | optional | The Vercel entrypoint caps uploads at **4 MB** regardless, because Vercel Functions reject request bodies over 4.5 MB. Longer recordings must be transcribed locally. |

Never set on Vercel: any `VITE_*` variable holding a secret, `HOST`, `PORT` or `GROQ_API_BASE_URL` (the last is only for a local test stub).

Environment variable changes apply to **new** deployments only: redeploy after changing them.

## 5. Architecture on Vercel

- `vercel.json` defines two services: `client` (Vite static build, with an SPA fallback to `index.html` for client-side routes) and `server` (Fastify, `apps/server/index.js` → `dist/serverless.cjs`, registering a Node HTTP listener synchronously and starting Fastify on the first request). Rewrites send `/api/*` to the server, with the original path, and everything else to the client.
- The server build runs `npm run build:vercel --workspace @ldg/server`. esbuild packages the shared workspace, Fastify, its plugins and Zod into one CommonJS file. The server pretest builds the same file before checking the HTTP listener, health, session and sign-in.
- The server service sets `"outputDirectory": "."`: without it Vercel treats `apps/server/dist` as a prebuilt output folder, picks `dist/app.js` (the app builder, not the entrypoint) because `app` sorts before `index`, and every `/api/*` request fails. With `"."` the runtime bundles `index.js` itself.
- Both are served from the same domain, so the session cookie and the same-origin checks work without CORS.
- The serverless entrypoint (`src/serverless.ts`) differs from the local server in four ways only: no loopback `Host` check (the public domain is the Host), Secure `__Host-` cookie, the platform client address for the login throttle, and the 4 MB upload cap.
- Uploaded audio exists only in a per-request temporary directory and is deleted after the request, as locally.

## 6. Manual steps on Vercel (not done by the code)

1. **Set the variables** of §4 for Production and Preview, then redeploy.
2. **Check** on the deployment: the sign-in screen appears, a wrong password is refused, the right one opens the app, and `/api/capabilities` answers 401 in a private window.
3. **Optional: Vercel Authentication** (*Settings → Deployment Protection → Vercel Authentication*). With **All Deployments** (not "Standard Protection", which leaves the production domain public) only signed-in members of your Vercel team can load any page, including the static client. App sign-in still applies behind it. Check that your plan offers this option before relying on it.
4. **Optional: a Firewall rate limit** (*Firewall → Custom rules*): limit `POST /api/auth/login` to, for example, 10 requests per minute per IP. This is the global limit the in-process throttle cannot provide. Availability depends on the plan.

## 7. Recovering

- **Forgot the password:** run `npm run auth:setup` (or `-- --print` for Vercel) again and replace `OWNER_PASSWORD_HASH`. Learning data is unaffected: it is in the browser.
- **Suspect a stolen session:** change `SESSION_SECRET` and redeploy. Every session ends immediately.
