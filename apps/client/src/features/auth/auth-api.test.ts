import { CLIENT_HEADER, CLIENT_HEADER_VALUE, capabilitiesResponseSchema } from '@ldg/shared';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiGet } from '@/lib/api-client';
import { onSessionExpired } from '@/lib/session-events';
import { AuthRequestError, describeAuthFailure, fetchSession, signIn, signOut, type AuthFailure } from './auth-api';

const fetchMock = vi.fn<typeof fetch>();

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } }));
  vi.stubGlobal('fetch', fetchMock);
}

async function failureOf(promise: Promise<unknown>): Promise<AuthFailure> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof AuthRequestError) return error.failure;
  }
  throw new Error('expected an AuthRequestError');
}

const signedIn = { configured: true, authenticated: true, expiresAt: '2026-12-13T12:00:00.000Z' };

describe('auth API calls', () => {
  it('signs in with the password as JSON, the client header and same-origin credentials', async () => {
    respond(200, signedIn);
    expect(await signIn('my passphrase')).toEqual(signedIn);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('/api/auth/login');
    expect(init?.method).toBe('POST');
    expect(init?.credentials).toBe('same-origin');
    expect((init?.headers as Record<string, string>)[CLIENT_HEADER]).toBe(CLIENT_HEADER_VALUE);
    expect(JSON.parse(String(init?.body))).toEqual({ password: 'my passphrase' });
  });

  it.each([
    [401, { error: { code: 'UNAUTHORIZED', message: 'x' } }, {}, { kind: 'wrong-password' }],
    [429, { error: { code: 'RATE_LIMITED', message: 'x' } }, { 'retry-after': '600' }, { kind: 'rate-limited', retryAfterSeconds: 600 }],
    [503, { error: { code: 'AUTH_NOT_CONFIGURED', message: 'x' } }, {}, { kind: 'not-configured' }],
    [502, '<html>Bad gateway</html>', {}, { kind: 'unreachable' }],
    [500, { error: { code: 'INTERNAL_ERROR', message: 'x' } }, {}, { kind: 'unexpected' }],
  ])('maps a %i response to a failure the form can explain', async (status, body, headers, expected) => {
    respond(status, body, headers);
    expect(await failureOf(signIn('x'))).toEqual(expected);
  });

  it('reports a network failure as unreachable', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);
    expect(await failureOf(fetchSession())).toEqual({ kind: 'unreachable' });
  });

  it('signs out with a POST', async () => {
    respond(200, { configured: true, authenticated: false, expiresAt: null });
    expect((await signOut()).authenticated).toBe(false);
    expect(fetchMock.mock.calls[0]?.[1]?.method).toBe('POST');
  });

  it('explains failures in Portuguese without technical detail', () => {
    expect(describeAuthFailure({ kind: 'wrong-password' })).toBe('Palavra-passe incorreta.');
    expect(describeAuthFailure({ kind: 'rate-limited', retryAfterSeconds: 600 })).toContain('10 minutos');
    expect(describeAuthFailure({ kind: 'rate-limited', retryAfterSeconds: 30 })).toContain('um minuto');
  });
});

describe('session expiry notifications', () => {
  it('fires when a private API call answers 401, but not for other errors', async () => {
    const listener = vi.fn();
    const unsubscribe = onSessionExpired(listener);
    respond(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in to continue.' } });
    await expect(apiGet('/api/capabilities', capabilitiesResponseSchema)).rejects.toMatchObject({ code: 'UNAUTHORIZED', status: 401 });
    expect(listener).toHaveBeenCalledTimes(1);

    respond(503, { error: { code: 'PROVIDER_UNAVAILABLE', message: 'x' } });
    await expect(apiGet('/api/capabilities', capabilitiesResponseSchema)).rejects.toMatchObject({ status: 503 });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
