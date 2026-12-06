import { createHmac, hkdfSync, randomBytes, timingSafeEqual } from 'node:crypto';

/*
 * Stateless, signed session tokens.
 *
 * Serverless functions run on many short-lived instances, so a session kept in
 * memory would be lost or unknown to the next instance, and this app has no
 * database (by design). The token therefore carries its own expiry and is
 * signed with HMAC-SHA256; any instance holding the same secret can verify it.
 *
 *   v1.<payload, base64url JSON { iat, exp, nonce }>.<HMAC, base64url>
 *
 * The signing key is derived from SESSION_SECRET *and* the stored password
 * hash, so changing the owner password, or rotating the secret, invalidates
 * every session at once. A single session cannot be revoked server-side before
 * it expires (that would need storage); signing out deletes the cookie in the
 * browser, and the lifetime is bounded by SESSION_TTL_HOURS.
 */

const VERSION = 'v1';
const MAX_TOKEN_LENGTH = 512;
/** Tolerated clock difference between instances for tokens "issued in the future". */
const CLOCK_SKEW_MS = 60_000;

export interface SessionClaims {
  readonly issuedAt: number;
  readonly expiresAt: number;
}

export function deriveSessionKey(sessionSecret: string, passwordHashText: string): Buffer {
  return Buffer.from(hkdfSync('sha256', sessionSecret, passwordHashText, 'linguas-de-gato session v1', 32));
}

function sign(key: Buffer, data: string): Buffer {
  return createHmac('sha256', key).update(data).digest();
}

export function createSessionToken(key: Buffer, now: number, ttlMs: number): { token: string; claims: SessionClaims } {
  const claims: SessionClaims = { issuedAt: now, expiresAt: now + ttlMs };
  const payload = Buffer.from(
    JSON.stringify({ iat: claims.issuedAt, exp: claims.expiresAt, nonce: randomBytes(12).toString('base64url') }),
  ).toString('base64url');
  const data = `${VERSION}.${payload}`;
  return { token: `${data}.${sign(key, data).toString('base64url')}`, claims };
}

/** Returns the claims of a genuine, unexpired token, or null for anything else. */
export function verifySessionToken(key: Buffer, token: string, now: number): SessionClaims | null {
  if (token.length > MAX_TOKEN_LENGTH) return null;
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== VERSION) return null;
  const [, payload, signature] = parts as [string, string, string];

  const expected = sign(key, `${VERSION}.${payload}`);
  const given = Buffer.from(signature, 'base64url');
  // Checked before parsing anything, so a forged payload is never interpreted.
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof parsed !== 'object' || parsed === null) return null;
  const { iat, exp } = parsed as { iat?: unknown; exp?: unknown };
  if (typeof iat !== 'number' || typeof exp !== 'number' || !Number.isFinite(iat) || !Number.isFinite(exp)) return null;
  if (exp <= now || iat > now + CLOCK_SKEW_MS || exp <= iat) return null;
  return { issuedAt: iat, expiresAt: exp };
}
