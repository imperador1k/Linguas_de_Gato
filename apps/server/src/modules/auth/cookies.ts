/*
 * Minimal cookie handling for the single session cookie. @fastify/cookie
 * would add a dependency for one cookie name and two attributes we always set.
 */

/** `__Host-` makes browsers require Secure, Path=/ and no Domain, so a sibling subdomain can't set or shadow it. */
export const SECURE_SESSION_COOKIE = '__Host-ldg_session';
/** Plain-HTTP loopback development can't use the `__Host-` prefix (it requires Secure). */
export const LOCAL_SESSION_COOKIE = 'ldg_session';

export function sessionCookieName(secure: boolean): string {
  return secure ? SECURE_SESSION_COOKIE : LOCAL_SESSION_COOKIE;
}

/** Returns the value of `name` from a Cookie header, or null. The first occurrence wins. */
export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    const value = part.slice(separator + 1).trim();
    return value === '' ? null : value;
  }
  return null;
}

interface CookieOptions {
  readonly secure: boolean;
  readonly maxAgeSeconds: number;
}

/**
 * HttpOnly: page scripts can't read it, so an injected script can't steal it.
 * SameSite=Strict: browsers never attach it to requests started by another site.
 */
export function serializeSessionCookie(value: string, { secure, maxAgeSeconds }: CookieOptions): string {
  const attributes = [
    `${sessionCookieName(secure)}=${value}`,
    'Path=/',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (secure) attributes.push('Secure');
  return attributes.join('; ');
}

export function clearSessionCookie(secure: boolean): string {
  return serializeSessionCookie('', { secure, maxAgeSeconds: 0 });
}
