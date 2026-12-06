import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';

/*
 * Owner password hashing with scrypt from node:crypto.
 *
 * Why scrypt rather than Argon2id: Argon2 is only built into Node from 24.7,
 * this project supports Node 22, and the alternatives are native or WASM
 * packages. scrypt is memory-hard, built in on every supported runtime
 * (including Vercel Functions), and OWASP's password storage guidance lists it
 * for exactly this case. The parameters below are OWASP's recommendation
 * (N = 2^17, r = 8, p = 1): about 128 MiB and a few hundred milliseconds per
 * attempt, which also makes online guessing slow.
 *
 * Stored format (no `$`, so it survives shells and .env files unquoted):
 *   scrypt:1:<log2 N>:<r>:<p>:<salt, base64url>:<key, base64url>
 */

const PREFIX = 'scrypt';
const FORMAT_VERSION = '1';
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

export const DEFAULT_SCRYPT_PARAMS = { logN: 17, r: 8, p: 1 } as const;

/** Weaker hashes are refused at startup, so a test-strength hash can't reach production. */
const MIN_LOG_N = 15;
const MAX_LOG_N = 20;

export interface ScryptParams {
  readonly logN: number;
  readonly r: number;
  readonly p: number;
}

export interface PasswordHash extends ScryptParams {
  readonly salt: Buffer;
  readonly key: Buffer;
}

export class PasswordHashFormatError extends Error {
  override readonly name = 'PasswordHashFormatError';
}

function scryptOptions({ logN, r, p }: ScryptParams): ScryptOptions {
  const N = 2 ** logN;
  // Node refuses to allocate more than `maxmem`; scrypt needs about 128 * N * r bytes.
  return { N, r, p, maxmem: 256 * N * r };
}

function derive(password: string, salt: Buffer, params: ScryptParams): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFC'), salt, KEY_LENGTH, scryptOptions(params), (error, key) => (error ? reject(error) : resolve(key)));
  });
}

const BASE64URL = /^[A-Za-z0-9_-]+$/;

/** Parses a stored hash. Messages never include the value itself. */
export function parsePasswordHash(encoded: string): PasswordHash {
  const parts = encoded.trim().split(':');
  if (parts.length !== 7 || parts[0] !== PREFIX || parts[1] !== FORMAT_VERSION) {
    throw new PasswordHashFormatError('is not a hash produced by "npm run auth:setup"');
  }
  const [, , logNText, rText, pText, saltText, keyText] = parts as [string, string, string, string, string, string, string];
  const [logN, r, p] = [logNText, rText, pText].map((value) => (/^\d{1,2}$/.test(value) ? Number(value) : Number.NaN)) as [number, number, number];
  if (!Number.isInteger(logN) || logN < MIN_LOG_N || logN > MAX_LOG_N) {
    throw new PasswordHashFormatError(`uses a cost below the minimum (log2 N must be ${MIN_LOG_N}–${MAX_LOG_N})`);
  }
  if (!Number.isInteger(r) || r < 8 || r > 32 || !Number.isInteger(p) || p < 1 || p > 4) {
    throw new PasswordHashFormatError('has unsupported scrypt parameters');
  }
  if (!BASE64URL.test(saltText) || !BASE64URL.test(keyText)) {
    throw new PasswordHashFormatError('is not a hash produced by "npm run auth:setup"');
  }
  const salt = Buffer.from(saltText, 'base64url');
  const key = Buffer.from(keyText, 'base64url');
  if (salt.length < SALT_LENGTH || key.length !== KEY_LENGTH) {
    throw new PasswordHashFormatError('is not a hash produced by "npm run auth:setup"');
  }
  return { logN, r, p, salt, key };
}

export function formatPasswordHash(hash: PasswordHash): string {
  return [PREFIX, FORMAT_VERSION, hash.logN, hash.r, hash.p, hash.salt.toString('base64url'), hash.key.toString('base64url')].join(':');
}

export async function hashPassword(password: string, params: ScryptParams = DEFAULT_SCRYPT_PARAMS): Promise<string> {
  const salt = randomBytes(SALT_LENGTH);
  const key = await derive(password, salt, params);
  return formatPasswordHash({ ...params, salt, key });
}

/** Constant-time comparison of the derived key; the work done doesn't depend on the password. */
export async function verifyPassword(password: string, hash: PasswordHash): Promise<boolean> {
  const candidate = await derive(password, hash.salt, hash);
  return candidate.length === hash.key.length && timingSafeEqual(candidate, hash.key);
}
