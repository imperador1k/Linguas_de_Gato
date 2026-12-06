/*
 * The API client reports a 401 from a private route here; the auth gate
 * listens and asks the owner to sign in again on top of the current page,
 * so work open in memory (a recording, an unsent answer) is not lost.
 */

const listeners = new Set<() => void>();

export function onSessionExpired(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Called by the API client for every failed response. Sign-in routes report their own 401s. */
export function reportApiStatus(path: string, status: number): void {
  if (status !== 401 || path.startsWith('/api/auth/')) return;
  for (const listener of listeners) listener();
}
