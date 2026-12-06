import { loginRequestSchema, type SessionResponse } from '@ldg/shared';
import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { AppError, parseInput } from '../errors.js';
import { verifyPassword } from '../modules/auth/password.js';
import { notConfigured, type SessionAuth } from '../modules/auth/session-auth.js';
import { LoginThrottle, type LoginThrottleOptions } from '../modules/auth/login-throttle.js';

export interface AuthRoutesOptions {
  readonly sessions: SessionAuth;
  readonly trustPlatformClientIp: boolean;
  readonly throttle?: LoginThrottleOptions;
  /** Each check costs ~128 MiB of memory; more parallel attempts than this are refused (per instance). */
  readonly maxConcurrentChecks?: number;
}

/** Login bodies are tiny; refusing anything bigger keeps hashing work bounded. */
const LOGIN_BODY_LIMIT_BYTES = 4 * 1024;

function firstForwarded(value: string | string[] | undefined): string | null {
  const raw = Array.isArray(value) ? value[0] : value;
  const first = raw?.split(',')[0]?.trim();
  return first ? first : null;
}

/**
 * The address login attempts are counted against. Behind Vercel the socket
 * address is the platform's, and Vercel overwrites the forwarding headers, so
 * they are trusted there; anywhere else they could be forged.
 */
function clientKey(request: FastifyRequest, trustPlatform: boolean): string {
  if (trustPlatform) {
    return firstForwarded(request.headers['x-vercel-forwarded-for']) ?? firstForwarded(request.headers['x-forwarded-for']) ?? request.ip;
  }
  return request.ip;
}

/**
 * Public routes: they are how a signed-out browser signs in. Everything else
 * under /api is registered behind `SessionAuth.requireSession` (see app.ts).
 * They still pass the request guards (Origin, Sec-Fetch-Site, client header),
 * which stop another site from signing the owner in or out (login CSRF).
 */
export const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (app, options) => {
  const { sessions } = options;
  const throttle = new LoginThrottle(options.throttle);
  const maxConcurrent = options.maxConcurrentChecks ?? 2;
  let running = 0;

  app.addHook('onSend', async (_request, reply) => {
    reply.header('cache-control', 'no-store');
  });

  app.get('/auth/session', async (request): Promise<SessionResponse> => sessions.describe(sessions.read(request)));

  app.post('/auth/login', { bodyLimit: LOGIN_BODY_LIMIT_BYTES }, async (request, reply): Promise<SessionResponse> => {
    if (!sessions.configured || !sessions.auth) throw notConfigured();

    const client = clientKey(request, options.trustPlatformClientIp);
    const decision = throttle.check(client, sessions.now());
    if (!decision.allowed) {
      reply.header('retry-after', String(decision.retryAfterSeconds));
      throw new AppError('RATE_LIMITED', 'Too many failed sign-in attempts. Try again later.', 429);
    }

    const { password } = parseInput(loginRequestSchema, request.body, 'Sign-in request');

    if (running >= maxConcurrent) {
      reply.header('retry-after', '1');
      throw new AppError('RATE_LIMITED', 'Another sign-in is being checked. Try again in a moment.', 429);
    }
    running += 1;
    let valid: boolean;
    try {
      valid = await verifyPassword(password, sessions.auth.passwordHash);
    } finally {
      running -= 1;
    }

    if (!valid) {
      throttle.recordFailure(client, sessions.now());
      // Logged without the client address or anything typed.
      request.log.warn('sign-in failed');
      throw new AppError('UNAUTHORIZED', 'The password is incorrect.', 401);
    }

    throttle.recordSuccess(client);
    request.log.info('signed in');
    return sessions.describe(sessions.issue(reply));
  });

  app.post('/auth/logout', async (_request, reply): Promise<SessionResponse> => {
    sessions.clear(reply);
    return sessions.describe(null);
  });
};
