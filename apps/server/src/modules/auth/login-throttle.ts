/*
 * Slows down password guessing.
 *
 * Scope, stated plainly: this state lives in the memory of one server process.
 * Locally that is the whole server. On Vercel each function instance keeps its
 * own counters, so the limits below are per instance, not global; an attacker
 * whose requests land on several instances gets more attempts. The global
 * defences are the slow password hash (every attempt costs ~100 MiB and a few
 * hundred ms), a long random passphrase from `npm run auth:setup`, and, if
 * wanted, a Vercel Firewall rate-limit rule on /api/auth/login (see
 * docs/DEPLOYMENT.md). Nothing here is persisted.
 */

export interface LoginThrottleOptions {
  /** Failed attempts allowed per client within the window. */
  readonly maxFailuresPerClient: number;
  /** Failed attempts allowed for all clients together within the window (per instance). */
  readonly maxFailuresTotal: number;
  readonly windowMs: number;
  /** Bounds memory if many distinct clients fail. */
  readonly maxTrackedClients: number;
}

export const DEFAULT_LOGIN_THROTTLE: LoginThrottleOptions = {
  maxFailuresPerClient: 5,
  maxFailuresTotal: 30,
  windowMs: 15 * 60_000,
  maxTrackedClients: 5_000,
};

export type ThrottleDecision = { readonly allowed: true } | { readonly allowed: false; readonly retryAfterSeconds: number };

export class LoginThrottle {
  private readonly failures = new Map<string, number[]>();
  private total: number[] = [];

  constructor(private readonly options: LoginThrottleOptions = DEFAULT_LOGIN_THROTTLE) {}

  private recent(times: number[], now: number): number[] {
    const since = now - this.options.windowMs;
    return times.filter((time) => time > since);
  }

  private blockedFor(times: number[], limit: number, now: number): number | null {
    if (times.length < limit) return null;
    // Blocked until the oldest failure that still counts leaves the window.
    const oldest = times[times.length - limit] ?? now;
    return Math.max(1, Math.ceil((oldest + this.options.windowMs - now) / 1000));
  }

  check(client: string, now: number): ThrottleDecision {
    this.total = this.recent(this.total, now);
    const mine = this.recent(this.failures.get(client) ?? [], now);
    const wait = this.blockedFor(mine, this.options.maxFailuresPerClient, now) ?? this.blockedFor(this.total, this.options.maxFailuresTotal, now);
    return wait === null ? { allowed: true } : { allowed: false, retryAfterSeconds: wait };
  }

  recordFailure(client: string, now: number): void {
    const mine = this.recent(this.failures.get(client) ?? [], now);
    mine.push(now);
    this.failures.delete(client);
    this.failures.set(client, mine);
    this.total.push(now);
    // Maps iterate in insertion order, so the first keys are the least recently failed.
    while (this.failures.size > this.options.maxTrackedClients) {
      const oldest = this.failures.keys().next().value;
      if (oldest === undefined) break;
      this.failures.delete(oldest);
    }
  }

  /** A correct password clears that client's failures (not the instance total). */
  recordSuccess(client: string): void {
    this.failures.delete(client);
  }
}
