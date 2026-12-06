import { CLIENT_HEADER, CLIENT_HEADER_VALUE, apiErrorResponseSchema, sessionResponseSchema, type SessionResponse } from '@ldg/shared';

/*
 * Sign-in calls. They use fetch directly (not the shared API client) because
 * the login form needs the Retry-After header of a 429, and because their 401s
 * mean "wrong password", not "session expired".
 */

export type AuthFailure =
  | { readonly kind: 'wrong-password' }
  | { readonly kind: 'rate-limited'; readonly retryAfterSeconds: number | null }
  | { readonly kind: 'not-configured' }
  | { readonly kind: 'unreachable' }
  | { readonly kind: 'unexpected' };

export class AuthRequestError extends Error {
  override readonly name = 'AuthRequestError';
  constructor(readonly failure: AuthFailure) {
    super(failure.kind);
  }
}

const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json', [CLIENT_HEADER]: CLIENT_HEADER_VALUE };

async function send(path: string, init: RequestInit): Promise<SessionResponse> {
  let response: Response;
  try {
    response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', ...init });
  } catch {
    throw new AuthRequestError({ kind: 'unreachable' });
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) {
    const parsed = sessionResponseSchema.safeParse(body);
    if (parsed.success) return parsed.data;
    throw new AuthRequestError({ kind: 'unexpected' });
  }
  const code = apiErrorResponseSchema.safeParse(body).data?.error.code;
  if (code === 'UNAUTHORIZED') throw new AuthRequestError({ kind: 'wrong-password' });
  if (code === 'AUTH_NOT_CONFIGURED') throw new AuthRequestError({ kind: 'not-configured' });
  if (code === 'RATE_LIMITED') {
    const retryAfter = Number(response.headers.get('retry-after'));
    throw new AuthRequestError({ kind: 'rate-limited', retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null });
  }
  // A proxy or platform error page (502/504 without our envelope) means the API isn't reachable.
  throw new AuthRequestError({ kind: code ? 'unexpected' : 'unreachable' });
}

export function fetchSession(): Promise<SessionResponse> {
  return send('/api/auth/session', { method: 'GET', headers: { Accept: 'application/json' } });
}

export function signIn(password: string): Promise<SessionResponse> {
  return send('/api/auth/login', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ password }) });
}

export function signOut(): Promise<SessionResponse> {
  return send('/api/auth/logout', { method: 'POST', headers: JSON_HEADERS, body: '{}' });
}

/** Portuguese message for a failed sign-in. Deliberately says nothing beyond what the owner needs. */
export function describeAuthFailure(failure: AuthFailure): string {
  switch (failure.kind) {
    case 'wrong-password':
      return 'Palavra-passe incorreta.';
    case 'rate-limited': {
      if (failure.retryAfterSeconds === null) return 'Demasiadas tentativas falhadas. Aguarde alguns minutos e tente novamente.';
      const minutes = Math.ceil(failure.retryAfterSeconds / 60);
      return minutes <= 1
        ? 'Demasiadas tentativas falhadas. Tente novamente dentro de um minuto.'
        : `Demasiadas tentativas falhadas. Tente novamente dentro de ${minutes} minutos.`;
    }
    case 'not-configured':
      return 'O início de sessão não está configurado neste servidor.';
    case 'unreachable':
      return 'Não foi possível contactar o servidor. Verifique a ligação e tente novamente.';
    case 'unexpected':
      return 'Não foi possível iniciar sessão. Tente novamente.';
  }
}
