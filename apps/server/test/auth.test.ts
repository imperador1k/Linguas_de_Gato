import { CLIENT_HEADER, CLIENT_HEADER_VALUE, apiErrorResponseSchema, sessionResponseSchema } from '@ldg/shared';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { ConfigError, loadConfig, type AppConfig, type AuthConfig } from '../src/config/env.js';
import { readCookie, serializeSessionCookie } from '../src/modules/auth/cookies.js';
import { LoginThrottle } from '../src/modules/auth/login-throttle.js';
import { hashPassword, parsePasswordHash, PasswordHashFormatError, verifyPassword } from '../src/modules/auth/password.js';
import { createSessionToken, deriveSessionKey, verifySessionToken } from '../src/modules/auth/session-token.js';
import { TEST_AUTH, TEST_PASSWORD, TEST_PASSWORD_HASH, TEST_SESSION_SECRET, sessionCookie } from './helpers/auth.js';

const HOUR = 3_600_000;

const baseConfig: AppConfig = {
  env: 'test',
  host: '127.0.0.1',
  port: 0,
  logLevel: 'silent',
  version: '0.0.0-test',
  clientDistDir: null,
  auth: TEST_AUTH,
  groqApiKey: null,
  groqBaseUrl: 'https://api.groq.test/openai/v1',
  transcription: { maxUploadBytes: 1024 * 1024, timeoutMs: 30_000 },
  assessment: { model: 'openai/gpt-oss-120b', responseFormat: 'auto', reasoningEffort: 'medium', timeoutMs: 30_000 },
};

/** The app's own fetch() from http://127.0.0.1:3001. */
const APP_HEADERS = {
  host: '127.0.0.1:3001',
  origin: 'http://127.0.0.1:3001',
  'sec-fetch-site': 'same-origin',
  'content-type': 'application/json',
  [CLIENT_HEADER]: CLIENT_HEADER_VALUE,
};

let app: FastifyInstance | undefined;
let clock = Date.parse('2026-12-06T12:00:00Z');

afterEach(async () => {
  await app?.close();
  app = undefined;
  clock = Date.parse('2026-12-06T12:00:00Z');
});

async function build(overrides: Partial<AppConfig> = {}, throttle?: { maxFailuresPerClient: number; maxFailuresTotal: number }) {
  app = await buildApp(
    { ...baseConfig, ...overrides },
    {
      now: () => clock,
      ...(throttle ? { loginThrottle: { ...throttle, windowMs: 15 * 60_000, maxTrackedClients: 100 } } : {}),
    },
  );
  await app.ready();
  return app;
}

function login(server: FastifyInstance, password: string, headers: Record<string, string> = {}) {
  return server.inject({ method: 'POST', url: '/api/auth/login', headers: { ...APP_HEADERS, ...headers }, payload: { password } });
}

function cookieFrom(response: LightMyRequestResponse): string {
  const header = response.headers['set-cookie'];
  if (typeof header !== 'string') throw new Error('expected one Set-Cookie header');
  return header.split(';')[0]!;
}

const errorCode = (response: LightMyRequestResponse) => apiErrorResponseSchema.parse(response.json()).error.code;

const privateCall = (server: FastifyInstance, cookie?: string) =>
  server.inject({ method: 'GET', url: '/api/capabilities', headers: cookie ? { cookie } : {} });

describe('password hashing', () => {
  it('produces a salted scrypt hash that verifies only the right password', async () => {
    const first = await hashPassword('a long passphrase', { logN: 15, r: 8, p: 1 });
    const second = await hashPassword('a long passphrase', { logN: 15, r: 8, p: 1 });
    expect(first).toMatch(/^scrypt:1:15:8:1:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$/);
    expect(first).not.toBe(second);
    expect(first).not.toContain('passphrase');
    expect(await verifyPassword('a long passphrase', parsePasswordHash(first))).toBe(true);
    expect(await verifyPassword('a long passphrase ', parsePasswordHash(first))).toBe(false);
    expect(await verifyPassword('', parsePasswordHash(first))).toBe(false);
  });

  it('uses OWASP-level parameters by default', async () => {
    expect(parsePasswordHash(await hashPassword('x'))).toMatchObject({ logN: 17, r: 8, p: 1 });
  });

  it.each([
    ['a plain password', 'hunter2'],
    ['another algorithm', '$argon2id$v=19$m=65536,t=3,p=4$abc$def'],
    ['a weak cost', TEST_PASSWORD_HASH.replace(':15:', ':10:')],
    ['a truncated key', TEST_PASSWORD_HASH.slice(0, -10)],
    ['an empty salt', 'scrypt:1:17:8:1::abc'],
  ])('rejects %s, without echoing it', (_label, value) => {
    expect(() => parsePasswordHash(value)).toThrow(PasswordHashFormatError);
    try {
      parsePasswordHash(value);
    } catch (error) {
      if (value.length > 3) expect((error as Error).message).not.toContain(value);
    }
  });
});

describe('session tokens and cookies', () => {
  const key = deriveSessionKey(TEST_SESSION_SECRET, TEST_PASSWORD_HASH);
  const now = Date.parse('2026-12-06T12:00:00Z');

  it('verifies a genuine token until it expires', () => {
    const { token, claims } = createSessionToken(key, now, 2 * HOUR);
    expect(verifySessionToken(key, token, now + HOUR)).toEqual(claims);
    expect(verifySessionToken(key, token, now + 2 * HOUR)).toBeNull();
  });

  it('rejects tampered, foreign, malformed and future tokens', () => {
    const { token } = createSessionToken(key, now, HOUR);
    const [version, payload, signature] = token.split('.') as [string, string, string];
    const forgedPayload = Buffer.from(JSON.stringify({ iat: now, exp: now + 1000 * HOUR, nonce: 'x' })).toString('base64url');
    expect(verifySessionToken(key, `${version}.${forgedPayload}.${signature}`, now)).toBeNull();
    expect(verifySessionToken(deriveSessionKey('another-secret-that-is-long-enough-0000', TEST_PASSWORD_HASH), token, now)).toBeNull();
    expect(verifySessionToken(key, `v2.${payload}.${signature}`, now)).toBeNull();
    expect(verifySessionToken(key, 'garbage', now)).toBeNull();
    expect(verifySessionToken(key, `${token}x`.repeat(20), now)).toBeNull();
    const { token: future } = createSessionToken(key, now + 10 * 60_000, HOUR);
    expect(verifySessionToken(key, future, now)).toBeNull();
  });

  it('is bound to the password hash: a new password invalidates old sessions', async () => {
    const { token } = createSessionToken(key, now, HOUR);
    const newHash = await hashPassword('a different password', { logN: 15, r: 8, p: 1 });
    expect(verifySessionToken(deriveSessionKey(TEST_SESSION_SECRET, newHash), token, now)).toBeNull();
  });

  it('reads one cookie by exact name', () => {
    expect(readCookie('a=1; ldg_session=abc; b=2', 'ldg_session')).toBe('abc');
    expect(readCookie('xldg_session=abc', 'ldg_session')).toBeNull();
    expect(readCookie('ldg_session=', 'ldg_session')).toBeNull();
    expect(readCookie(undefined, 'ldg_session')).toBeNull();
  });

  it('serialises the cookie with HttpOnly, SameSite=Strict, Path=/, and Secure plus __Host- only when asked', () => {
    expect(serializeSessionCookie('v', { secure: false, maxAgeSeconds: 60 })).toBe('ldg_session=v; Path=/; Max-Age=60; HttpOnly; SameSite=Strict');
    expect(serializeSessionCookie('v', { secure: true, maxAgeSeconds: 60 })).toBe('__Host-ldg_session=v; Path=/; Max-Age=60; HttpOnly; SameSite=Strict; Secure');
  });
});

describe('login throttle (per process)', () => {
  it('blocks a client after repeated failures until the window passes, and a success clears it', () => {
    const throttle = new LoginThrottle({ maxFailuresPerClient: 2, maxFailuresTotal: 10, windowMs: 60_000, maxTrackedClients: 10 });
    throttle.recordFailure('a', 0);
    expect(throttle.check('a', 1).allowed).toBe(true);
    throttle.recordFailure('a', 1_000);
    expect(throttle.check('a', 2_000)).toEqual({ allowed: false, retryAfterSeconds: 58 });
    expect(throttle.check('b', 2_000).allowed).toBe(true);
    expect(throttle.check('a', 61_001).allowed).toBe(true);
    throttle.recordSuccess('a');
    expect(throttle.check('a', 2_000).allowed).toBe(true);
  });

  it('caps failures across all clients and bounds the memory it uses', () => {
    const throttle = new LoginThrottle({ maxFailuresPerClient: 5, maxFailuresTotal: 3, windowMs: 60_000, maxTrackedClients: 2 });
    for (const client of ['a', 'b', 'c']) throttle.recordFailure(client, 0);
    expect(throttle.check('d', 1).allowed).toBe(false);
    expect(throttle.check('d', 60_001).allowed).toBe(true);
  });
});

describe('configuration', () => {
  const runtime = { version: '0.0.0-test', clientDistDir: null };

  it('enables sign-in only when both variables are set', () => {
    expect(loadConfig({}, runtime).auth).toBeNull();
    const config = loadConfig({ OWNER_PASSWORD_HASH: TEST_PASSWORD_HASH, SESSION_SECRET: TEST_SESSION_SECRET }, runtime);
    expect(config.auth?.sessionTtlMs).toBe(168 * HOUR);
    expect(loadConfig({ OWNER_PASSWORD_HASH: TEST_PASSWORD_HASH, SESSION_SECRET: TEST_SESSION_SECRET, SESSION_TTL_HOURS: '12' }, runtime).auth?.sessionTtlMs).toBe(12 * HOUR);
  });

  it.each([
    [{ OWNER_PASSWORD_HASH: TEST_PASSWORD_HASH }, 'set together'],
    [{ SESSION_SECRET: TEST_SESSION_SECRET }, 'set together'],
    [{ OWNER_PASSWORD_HASH: 'my-password', SESSION_SECRET: TEST_SESSION_SECRET }, 'OWNER_PASSWORD_HASH'],
    [{ OWNER_PASSWORD_HASH: TEST_PASSWORD_HASH, SESSION_SECRET: 'short' }, 'SESSION_SECRET'],
    [{ OWNER_PASSWORD_HASH: TEST_PASSWORD_HASH, SESSION_SECRET: TEST_SESSION_SECRET, SESSION_TTL_HOURS: '9999' }, 'SESSION_TTL_HOURS'],
  ])('refuses to start with an incomplete or invalid credential (%#)', (env, expected) => {
    expect(() => loadConfig(env, runtime)).toThrow(ConfigError);
    try {
      loadConfig(env, runtime);
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain(expected);
      expect(message).not.toContain('my-password');
      expect(message).not.toContain(TEST_SESSION_SECRET);
    }
  });
});

describe('POST /api/auth/login', () => {
  it('signs the owner in with the right password and sets a session cookie', async () => {
    const server = await build();
    const response = await login(server, TEST_PASSWORD);
    expect(response.statusCode).toBe(200);
    expect(sessionResponseSchema.parse(response.json())).toEqual({
      configured: true,
      authenticated: true,
      expiresAt: new Date(clock + TEST_AUTH.sessionTtlMs).toISOString(),
    });
    const setCookie = String(response.headers['set-cookie']);
    expect(setCookie).toMatch(/^ldg_session=v1\.[\w-]+\.[\w-]+; Path=\/; Max-Age=604800; HttpOnly; SameSite=Strict$/);
    expect(response.headers['cache-control']).toBe('no-store');
    // Nothing secret travels back.
    expect(response.body).not.toContain(TEST_PASSWORD_HASH);
    expect(response.body).not.toContain(TEST_SESSION_SECRET);
  });

  it('refuses a wrong password with 401 and no cookie', async () => {
    const server = await build();
    const response = await login(server, 'wrong password');
    expect(response.statusCode).toBe(401);
    expect(errorCode(response)).toBe('UNAUTHORIZED');
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(response.body).not.toContain('wrong password');
  });

  it.each([
    ['an empty body', undefined],
    ['an empty password', { password: '' }],
    ['unknown fields', { password: TEST_PASSWORD, username: 'admin' }],
    ['an oversized password', { password: 'x'.repeat(1025) }],
  ])('rejects %s without a session', async (_label, payload) => {
    const server = await build();
    const response = await server.inject({ method: 'POST', url: '/api/auth/login', headers: APP_HEADERS, ...(payload ? { payload } : {}) });
    expect([400, 413]).toContain(response.statusCode);
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('blocks repeated failures from one client, even with the right password, and says when to retry', async () => {
    const server = await build({}, { maxFailuresPerClient: 3, maxFailuresTotal: 50 });
    for (let attempt = 0; attempt < 3; attempt += 1) expect((await login(server, `guess ${attempt}`)).statusCode).toBe(401);
    const blocked = await login(server, TEST_PASSWORD);
    expect(blocked.statusCode).toBe(429);
    expect(errorCode(blocked)).toBe('RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(blocked.headers['set-cookie']).toBeUndefined();
    clock += 16 * 60_000;
    expect((await login(server, TEST_PASSWORD)).statusCode).toBe(200);
  });

  it('ignores forwarding headers locally, where they could be forged', async () => {
    const server = await build({}, { maxFailuresPerClient: 2, maxFailuresTotal: 50 });
    for (const ip of ['198.51.100.1', '198.51.100.2']) await login(server, 'guess', { 'x-forwarded-for': ip });
    expect((await login(server, 'guess', { 'x-forwarded-for': '198.51.100.3' })).statusCode).toBe(429);
  });

  it('counts per platform client address behind Vercel', async () => {
    const server = await build({ trustPlatformClientIp: true, enforceLoopbackHost: false }, { maxFailuresPerClient: 2, maxFailuresTotal: 50 });
    for (let attempt = 0; attempt < 2; attempt += 1) await login(server, 'guess', { 'x-vercel-forwarded-for': '198.51.100.1' });
    expect((await login(server, 'guess', { 'x-vercel-forwarded-for': '198.51.100.1' })).statusCode).toBe(429);
    expect((await login(server, TEST_PASSWORD, { 'x-vercel-forwarded-for': '198.51.100.9' })).statusCode).toBe(200);
  });

  it.each([
    ['a cross-site request', { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' }],
    ['a foreign Origin', { origin: 'https://evil.example' }],
    ['an opaque Origin', { origin: 'null' }],
    ['a missing client header', { [CLIENT_HEADER]: '' }],
  ])('refuses login CSRF: %s', async (_label, headers) => {
    const server = await build();
    const response = await login(server, TEST_PASSWORD, headers);
    expect(response.statusCode).toBe(403);
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('answers 503 and never signs anyone in when no credential is configured', async () => {
    const server = await build({ auth: null });
    const response = await login(server, TEST_PASSWORD);
    expect(response.statusCode).toBe(503);
    expect(errorCode(response)).toBe('AUTH_NOT_CONFIGURED');
    const session = sessionResponseSchema.parse((await server.inject({ method: 'GET', url: '/api/auth/session' })).json());
    expect(session).toEqual({ configured: false, authenticated: false, expiresAt: null });
  });
});

describe('private routes', () => {
  it('refuses requests without a session, and accepts a valid one', async () => {
    const server = await build();
    const anonymous = await privateCall(server);
    expect(anonymous.statusCode).toBe(401);
    expect(errorCode(anonymous)).toBe('UNAUTHORIZED');
    const signedIn = await privateCall(server, cookieFrom(await login(server, TEST_PASSWORD)));
    expect(signedIn.statusCode).toBe(200);
    expect(signedIn.headers['cache-control']).toBe('no-store');
  });

  it.each([
    ['a forged cookie', 'ldg_session=v1.eyJpYXQiOjB9.c2lnbmF0dXJl'],
    ['a cookie for another secret', sessionCookie({ auth: { ...TEST_AUTH, sessionSecret: 'another-secret-that-is-long-enough-1234' } as AuthConfig })],
    ['the Secure cookie name on the local server', sessionCookie({ secure: true })],
  ])('refuses %s', async (_label, cookie) => {
    const server = await build();
    expect((await privateCall(server, cookie)).statusCode).toBe(401);
  });

  it('expires the session after SESSION_TTL_HOURS', async () => {
    const server = await build();
    const cookie = cookieFrom(await login(server, TEST_PASSWORD));
    clock += TEST_AUTH.sessionTtlMs - 1;
    expect((await privateCall(server, cookie)).statusCode).toBe(200);
    clock += 1;
    expect((await privateCall(server, cookie)).statusCode).toBe(401);
  });

  it('protects every private route, whatever the method or spelling of the path', async () => {
    const server = await build();
    const routes = server.printRoutes({ commonPrefix: false });
    for (const [method, url] of [
      ['GET', '/api/capabilities'],
      ['GET', '/api/%63apabilities'],
      ['POST', '/api/transcriptions'],
      ['POST', '/api/speaking/assessments'],
      ['POST', '/api/speaking/follow-ups'],
      ['POST', '/api/speaking/conversation'],
      ['POST', '/api/speaking/conversation/review'],
      ['POST', '/api/speaking/conversation/hint'],
      ['POST', '/api/exercises/generate'],
      ['POST', '/api/writing/assessments'],
      ['POST', '/api/writing/improvements'],
      ['POST', '/api/grammar/evaluations'],
      ['POST', '/api/vocabulary/lookups'],
      ['POST', '/api/vocabulary/evaluations'],
      ['POST', '/api/%76ocabulary/lookups'],
    ] as const) {
      const response = await server.inject({ method, url, headers: method === 'POST' ? APP_HEADERS : {}, ...(method === 'POST' ? { payload: {} } : {}) });
      expect(response.statusCode, `${method} ${url}`).toBe(401);
    }
    expect(routes).toContain('capabilities');
  });

  it('answers 503 on private routes when no credential is configured', async () => {
    const server = await build({ auth: null });
    const response = await privateCall(server, sessionCookie());
    expect(response.statusCode).toBe(503);
    expect(errorCode(response)).toBe('AUTH_NOT_CONFIGURED');
  });

  it('keeps the health probe public and free of configuration details', async () => {
    const server = await build();
    const response = await server.inject({ method: 'GET', url: '/api/health' });
    expect(response.statusCode).toBe(200);
    expect(Object.keys(response.json() as object).sort()).toEqual(['status', 'uptimeSeconds', 'version']);
  });
});

describe('GET /api/auth/session and POST /api/auth/logout', () => {
  it('reports the session, and signing out clears the cookie', async () => {
    const server = await build();
    expect(sessionResponseSchema.parse((await server.inject({ method: 'GET', url: '/api/auth/session' })).json()).authenticated).toBe(false);

    const cookie = cookieFrom(await login(server, TEST_PASSWORD));
    const session = await server.inject({ method: 'GET', url: '/api/auth/session', headers: { cookie } });
    expect(sessionResponseSchema.parse(session.json()).authenticated).toBe(true);
    expect(session.headers['cache-control']).toBe('no-store');

    const logout = await server.inject({ method: 'POST', url: '/api/auth/logout', headers: { ...APP_HEADERS, cookie }, payload: {} });
    expect(logout.statusCode).toBe(200);
    expect(sessionResponseSchema.parse(logout.json()).authenticated).toBe(false);
    expect(String(logout.headers['set-cookie'])).toBe('ldg_session=; Path=/; Max-Age=0; HttpOnly; SameSite=Strict');
  });

  it('refuses a cross-site logout (a forced sign-out is still a CSRF)', async () => {
    const server = await build();
    const response = await server.inject({ method: 'POST', url: '/api/auth/logout', headers: { ...APP_HEADERS, 'sec-fetch-site': 'cross-site' }, payload: {} });
    expect(response.statusCode).toBe(403);
    expect(response.headers['set-cookie']).toBeUndefined();
  });
});
