import { z } from 'zod';

/**
 * Owner-only sign-in. There is exactly one account, configured on the server,
 * so the request carries the password alone: there is no username to guess or
 * enumerate, and no registration endpoint exists.
 */

/** Long enough for any passphrase; short enough that hashing it can't be abused. */
export const MAX_PASSWORD_LENGTH = 1024;

export const loginRequestSchema = z
  .object({
    password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
  })
  .strict();

export type LoginRequest = z.infer<typeof loginRequestSchema>;

/** `GET /api/auth/session`, and the body of a successful login. */
export const sessionResponseSchema = z.object({
  /** False when the server has no owner credential: nobody can sign in. */
  configured: z.boolean(),
  authenticated: z.boolean(),
  /** ISO timestamp of the session's hard expiry, or null when signed out. */
  expiresAt: z.string().datetime().nullable(),
});

export type SessionResponse = z.infer<typeof sessionResponseSchema>;
