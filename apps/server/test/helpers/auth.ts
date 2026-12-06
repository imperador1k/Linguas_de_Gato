import type { FastifyInstance, InjectOptions } from 'fastify';
import type { AuthConfig } from '../../src/config/env.js';
import { LOCAL_SESSION_COOKIE, SECURE_SESSION_COOKIE } from '../../src/modules/auth/cookies.js';
import { hashPassword, parsePasswordHash } from '../../src/modules/auth/password.js';
import { createSessionToken, deriveSessionKey } from '../../src/modules/auth/session-token.js';

/*
 * A test-only owner credential. The hash uses the lowest cost the server
 * accepts (log2 N = 15) so the suite stays fast; nothing here is a real secret.
 */

export const TEST_PASSWORD = 'correct horse battery staple';
export const TEST_SESSION_SECRET = 'test-session-secret-not-a-real-secret-0123456789';
export const TEST_PASSWORD_HASH = await hashPassword(TEST_PASSWORD, { logN: 15, r: 8, p: 1 });

export const TEST_AUTH: AuthConfig = {
  passwordHash: parsePasswordHash(TEST_PASSWORD_HASH),
  passwordHashText: TEST_PASSWORD_HASH,
  sessionSecret: TEST_SESSION_SECRET,
  sessionTtlMs: 7 * 24 * 3_600_000,
};

/** A Cookie header carrying a valid owner session, as the browser would send after signing in. */
export function sessionCookie(options: { auth?: AuthConfig; now?: number; secure?: boolean } = {}): string {
  const auth = options.auth ?? TEST_AUTH;
  const key = deriveSessionKey(auth.sessionSecret, auth.passwordHashText);
  const { token } = createSessionToken(key, options.now ?? Date.now(), auth.sessionTtlMs);
  return `${options.secure ? SECURE_SESSION_COOKIE : LOCAL_SESSION_COOKIE}=${token}`;
}

export const OWNER_SESSION = { cookie: sessionCookie() };

/**
 * Feature tests exercise the routes as the signed-in owner: every injected
 * request carries the session cookie unless it sets its own Cookie header.
 * Authentication itself is tested without this, in auth.test.ts.
 */
export function asOwner(app: FastifyInstance): FastifyInstance {
  const inject = app.inject.bind(app) as (options: InjectOptions) => ReturnType<FastifyInstance['inject']>;
  const signedIn = (options: InjectOptions) => inject({ ...options, headers: { ...OWNER_SESSION, ...options.headers } });
  return Object.assign(app, { inject: signedIn as unknown as FastifyInstance['inject'] });
}
