import { DEFAULT_TRANSCRIPTION_MAX_BYTES, MAX_CONFIGURABLE_TRANSCRIPTION_BYTES } from '@ldg/shared';
import { z } from 'zod';
import { parsePasswordHash, PasswordHashFormatError, type PasswordHash } from '../modules/auth/password.js';

const MB = 1024 ** 2;
const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', 'localhost', '[::1]']);

/** Verified on 2026-11-19: available on Groq, supports strict Structured Outputs and reasoning_effort. */
export const DEFAULT_CHAT_MODEL = 'openai/gpt-oss-120b';

const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess((value) => (typeof value === 'string' && value.trim() === '' ? undefined : value), z.coerce.number().pipe(schema).optional());

/**
 * The Groq API base URL. Overridable for tests and local stubs, but the API
 * key must never travel over plain HTTP to another machine: only https, or
 * http on a loopback address, is accepted.
 */
const groqBaseUrl = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .trim()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return url.protocol === 'https:' || (url.protocol === 'http:' && LOOPBACK_HOSTNAMES.has(url.hostname));
    }, 'must use https (http is allowed only for 127.0.0.1/localhost)')
    .default('https://api.groq.com/openai/v1'),
);

const optionalSecret = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().trim().min(1).default('127.0.0.1'),
  PORT: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.coerce.number().int().min(1).max(65_535).default(3001),
  ),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  GROQ_API_KEY: optionalSecret,
  GROQ_API_BASE_URL: groqBaseUrl,
  /** Upload limit in MB. 25 matches Groq's free tier; raise only if your Groq plan allows larger files. */
  TRANSCRIPTION_MAX_UPLOAD_MB: optionalNumber(
    z
      .number()
      .positive()
      .max(MAX_CONFIGURABLE_TRANSCRIPTION_BYTES / MB, `must be at most ${MAX_CONFIGURABLE_TRANSCRIPTION_BYTES / MB}`),
  ),
  /** Upper bound for one provider request, upload included. */
  TRANSCRIPTION_TIMEOUT_SECONDS: optionalNumber(z.number().int().min(10).max(1800)),
  /** Groq chat model for speaking feedback. */
  GROQ_CHAT_MODEL: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9._/:-]{1,100}$/, 'must be a model id such as openai/gpt-oss-120b')
      .default(DEFAULT_CHAT_MODEL),
  ),
  /**
   * `auto` uses strict JSON Schema (Structured Outputs) for models documented
   * to support it, and JSON Object Mode otherwise. Both are validated with Zod.
   */
  GROQ_CHAT_RESPONSE_FORMAT: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.enum(['auto', 'json_schema', 'json_object']).default('auto'),
  ),
  /** Sent only to GPT-OSS models, the ones documented to accept it. */
  GROQ_REASONING_EFFORT: z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    z.enum(['low', 'medium', 'high']).default('medium'),
  ),
  ASSESSMENT_TIMEOUT_SECONDS: optionalNumber(z.number().int().min(10).max(600)),
  /** The owner's password hash from `npm run auth:setup`. Never the password itself. */
  OWNER_PASSWORD_HASH: optionalSecret.superRefine((value, context) => {
    if (value === undefined) return;
    try {
      parsePasswordHash(value);
    } catch (error) {
      // The message describes the problem, never the value.
      context.addIssue({ code: 'custom', message: error instanceof PasswordHashFormatError ? error.message : 'is invalid' });
    }
  }),
  /** Signs session cookies. At least 32 characters; `npm run auth:setup` generates 43 random ones. */
  SESSION_SECRET: optionalSecret.refine((value) => value === undefined || value.length >= 32, 'must be at least 32 characters'),
  /** How long a sign-in lasts, in hours (1–720). Default 168 (7 days). */
  SESSION_TTL_HOURS: optionalNumber(z.number().int().min(1).max(720)),
});

export const DEFAULT_TRANSCRIPTION_TIMEOUT_SECONDS = 300;
export const DEFAULT_ASSESSMENT_TIMEOUT_SECONDS = 120;
export const DEFAULT_SESSION_TTL_HOURS = 168;

export interface AuthConfig {
  /** Parsed owner password hash; the original text is kept to bind session keys to it. */
  readonly passwordHash: PasswordHash;
  readonly passwordHashText: string;
  readonly sessionSecret: string;
  readonly sessionTtlMs: number;
}

export type LogLevel = z.infer<typeof envSchema>['LOG_LEVEL'];

export interface AppConfig {
  readonly env: 'development' | 'test' | 'production';
  readonly host: string;
  readonly port: number;
  readonly logLevel: LogLevel;
  readonly version: string;
  /** Absolute path to the built client; when set, the server also serves the SPA. */
  readonly clientDistDir: string | null;
  /**
   * Whether state-changing requests must carry a loopback `Host` header (the
   * DNS-rebinding defence in plugins/request-guards.ts). Omitted, it is on
   * whenever the server is bound to loopback, which is what the local server
   * relies on. Only the serverless entrypoint turns it off: there the platform
   * routes by the public domain and there is no loopback socket to rebind to.
   * Deliberately not an environment variable, so it can't be disabled by a
   * misconfigured `.env`.
   */
  readonly enforceLoopbackHost?: boolean;
  /**
   * Owner sign-in. Null when OWNER_PASSWORD_HASH and SESSION_SECRET are both
   * unset: the server then fails closed (every private route answers 503 and
   * nobody can sign in) rather than running without authentication.
   */
  readonly auth: AuthConfig | null;
  /**
   * Marks the session cookie Secure (and uses the `__Host-` name). Only the
   * serverless entrypoint sets it: the deployment is always HTTPS, while the
   * local server is plain HTTP on loopback by design.
   */
  readonly secureCookies?: boolean;
  /**
   * Take the client address for login throttling from the platform's
   * `x-vercel-forwarded-for` / `x-forwarded-for`. Only safe behind Vercel,
   * which overwrites these headers; locally they would be client-controlled.
   */
  readonly trustPlatformClientIp?: boolean;
  readonly groqApiKey: string | null;
  readonly groqBaseUrl: string;
  readonly transcription: {
    readonly maxUploadBytes: number;
    readonly timeoutMs: number;
  };
  readonly assessment: {
    readonly model: string;
    readonly responseFormat: 'auto' | 'json_schema' | 'json_object';
    readonly reasoningEffort: 'low' | 'medium' | 'high';
    readonly timeoutMs: number;
  };
}

export class ConfigError extends Error {
  override readonly name = 'ConfigError';
}

/**
 * Validates environment variables. Error messages name the offending
 * variables but never echo their values, so secrets cannot leak into logs.
 */
export function loadConfig(
  source: NodeJS.ProcessEnv,
  runtime: { version: string; clientDistDir: string | null },
): AppConfig {
  const parsed = envSchema.safeParse(source);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(root)'}: ${issue.message}`)
      .join('; ');
    throw new ConfigError(`Invalid environment configuration — ${problems}`);
  }

  const env = parsed.data;
  if ((env.OWNER_PASSWORD_HASH === undefined) !== (env.SESSION_SECRET === undefined)) {
    throw new ConfigError('Invalid environment configuration — OWNER_PASSWORD_HASH and SESSION_SECRET must be set together');
  }
  const auth: AuthConfig | null =
    env.OWNER_PASSWORD_HASH !== undefined && env.SESSION_SECRET !== undefined
      ? {
          passwordHash: parsePasswordHash(env.OWNER_PASSWORD_HASH),
          passwordHashText: env.OWNER_PASSWORD_HASH,
          sessionSecret: env.SESSION_SECRET,
          sessionTtlMs: (env.SESSION_TTL_HOURS ?? DEFAULT_SESSION_TTL_HOURS) * 3_600_000,
        }
      : null;
  return {
    env: env.NODE_ENV,
    host: env.HOST,
    port: env.PORT,
    logLevel: env.LOG_LEVEL,
    version: runtime.version,
    clientDistDir: runtime.clientDistDir,
    auth,
    groqApiKey: env.GROQ_API_KEY ?? null,
    groqBaseUrl: env.GROQ_API_BASE_URL.replace(/\/+$/, ''),
    transcription: {
      maxUploadBytes:
        env.TRANSCRIPTION_MAX_UPLOAD_MB === undefined
          ? DEFAULT_TRANSCRIPTION_MAX_BYTES
          : Math.floor(env.TRANSCRIPTION_MAX_UPLOAD_MB * MB),
      timeoutMs: (env.TRANSCRIPTION_TIMEOUT_SECONDS ?? DEFAULT_TRANSCRIPTION_TIMEOUT_SECONDS) * 1000,
    },
    assessment: {
      model: env.GROQ_CHAT_MODEL,
      responseFormat: env.GROQ_CHAT_RESPONSE_FORMAT,
      reasoningEffort: env.GROQ_REASONING_EFFORT,
      timeoutMs: (env.ASSESSMENT_TIMEOUT_SECONDS ?? DEFAULT_ASSESSMENT_TIMEOUT_SECONDS) * 1000,
    },
  };
}

export function isLoopbackHost(host: string): boolean {
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}
