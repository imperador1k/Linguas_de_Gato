import type { FastifyReply, FastifyRequest } from 'fastify';
import type { SessionResponse } from '@ldg/shared';
import type { AuthConfig } from '../../config/env.js';
import { AppError } from '../../errors.js';
import { clearSessionCookie, readCookie, serializeSessionCookie, sessionCookieName } from './cookies.js';
import { createSessionToken, deriveSessionKey, verifySessionToken, type SessionClaims } from './session-token.js';

export interface SessionAuthOptions {
  readonly auth: AuthConfig | null;
  readonly secureCookies: boolean;
  readonly now: () => number;
}

/**
 * Everything the routes need to know about sessions, built once per app.
 * With no owner credential configured it fails closed: no session is ever
 * valid and every private route answers 503.
 */
export class SessionAuth {
  private readonly key: Buffer | null;

  constructor(private readonly options: SessionAuthOptions) {
    this.key = options.auth ? deriveSessionKey(options.auth.sessionSecret, options.auth.passwordHashText) : null;
  }

  get configured(): boolean {
    return this.options.auth !== null;
  }

  get auth(): AuthConfig | null {
    return this.options.auth;
  }

  now(): number {
    return this.options.now();
  }

  /** The current request's session, or null if absent, forged, expired or unconfigured. */
  read(request: FastifyRequest): SessionClaims | null {
    if (!this.key) return null;
    const token = readCookie(request.headers.cookie, sessionCookieName(this.options.secureCookies));
    return token ? verifySessionToken(this.key, token, this.options.now()) : null;
  }

  /** Starts a session: sets the cookie and returns its claims. */
  issue(reply: FastifyReply): SessionClaims {
    if (!this.key || !this.options.auth) throw notConfigured();
    const { token, claims } = createSessionToken(this.key, this.options.now(), this.options.auth.sessionTtlMs);
    reply.header('set-cookie', serializeSessionCookie(token, { secure: this.options.secureCookies, maxAgeSeconds: this.options.auth.sessionTtlMs / 1000 }));
    return claims;
  }

  clear(reply: FastifyReply): void {
    reply.header('set-cookie', clearSessionCookie(this.options.secureCookies));
  }

  describe(claims: SessionClaims | null): SessionResponse {
    return {
      configured: this.configured,
      authenticated: claims !== null,
      expiresAt: claims ? new Date(claims.expiresAt).toISOString() : null,
    };
  }

  /** onRequest hook for private routes: runs before the body is read, so blocked uploads are never parsed. */
  readonly requireSession = async (request: FastifyRequest): Promise<void> => {
    if (!this.configured) throw notConfigured();
    if (!this.read(request)) throw new AppError('UNAUTHORIZED', 'Sign in to continue.', 401);
  };
}

export function notConfigured(): AppError {
  return new AppError('AUTH_NOT_CONFIGURED', 'Sign-in is not configured on this server.', 503);
}
