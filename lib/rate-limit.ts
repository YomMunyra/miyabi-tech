// In-process fixed-window rate limiter (Phase 10 hardening).
//
// Protects the public auth endpoints (login/register) from brute-force and
// account-creation spam. A fixed-window counter tracks attempts per client IP:
// when a window's allowance is used up, further attempts get a 429 until the
// window rolls over. Attempts are counted BEFORE credentials are checked, so
// a bad login consumes budget exactly like a good one.
//
// This is an IN-PROCESS limiter: state lives in a plain Map on the running
// process. That is the deliberate, documented choice for the current
// single-process dev/deployment model — no Redis or other external service is
// required (docs/PROJECT_ARCHITECTURE.md §17). Known trade-offs:
//   - counters reset when the process restarts,
//   - with more than one serverless instance each instance keeps its own
//     counters, and a client that rotates IP addresses is not bound.
// These limits are acceptable for this milestone; a production deployment
// would move the counters to a shared store.
//
// `now` (clock) and `store` are injectable so the limiter is deterministic
// and directly unit-testable.

export type RateLimitState = {
  count: number;
  windowStart: number;
};

export type RateLimitStore = {
  get(key: string): RateLimitState | undefined;
  set(key: string, state: RateLimitState): void;
};

// Default in-memory store: a plain Map of key → state.
export class MapRateLimitStore implements RateLimitStore {
  private readonly buckets = new Map<string, RateLimitState>();

  get(key: string): RateLimitState | undefined {
    return this.buckets.get(key);
  }

  set(key: string, state: RateLimitState): void {
    this.buckets.set(key, state);
  }
}

export type FixedWindowLimiterOptions = {
  windowMs: number;
  max: number;
  now?: () => number;
  store?: RateLimitStore;
};

export class FixedWindowLimiter {
  private readonly windowMs: number;
  private readonly max: number;
  private readonly now: () => number;
  private readonly store: RateLimitStore;

  constructor(options: FixedWindowLimiterOptions) {
    this.windowMs = options.windowMs;
    this.max = options.max;
    this.now = options.now ?? Date.now;
    this.store = options.store ?? new MapRateLimitStore();
  }

  // Records one attempt for `key` and returns whether it is still allowed.
  // Once `max` attempts are consumed within a window, further attempts return
  // false until the window expires (at which point the bucket resets).
  consume(key: string): boolean {
    const current = this.now();
    const state = this.store.get(key);

    if (!state || state.windowStart + this.windowMs <= current) {
      this.store.set(key, { count: 1, windowStart: current });
      return true;
    }

    if (state.count < this.max) {
      this.store.set(key, { ...state, count: state.count + 1 });
      return true;
    }

    return false;
  }

  // Attempts recorded for `key` in the current window (0 when none or expired).
  attempts(key: string): number {
    const current = this.now();
    const state = this.store.get(key);
    if (!state || state.windowStart + this.windowMs <= current) return 0;
    return state.count;
  }
}

// Best-effort client IP for rate-limit keys, read from the standard proxy
// headers (`x-forwarded-for` is a comma-separated list of proxies — the
// client is the first entry). Falls back to `x-real-ip`, then to a shared
// "unknown" bucket so the limiter still binds when no IP can be determined.
export function clientIpFrom(request: { headers: Headers }): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

// Auth-endpoint limits. 15-minute fixed windows; values chosen to stop
// brute-force / spam while never inconveniencing normal use.
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_MAX_ATTEMPTS = 10;
export const REGISTER_WINDOW_MS = 15 * 60 * 1000;
export const REGISTER_MAX_ATTEMPTS = 20;

// Generic 429 message — reveals nothing about the account or request.
export const RATE_LIMIT_MESSAGE = "Too many attempts. Please try again later.";

// Per-endpoint singletons (one shared bucket space per running process).
export const loginLimiter = new FixedWindowLimiter({
  windowMs: LOGIN_WINDOW_MS,
  max: LOGIN_MAX_ATTEMPTS,
});
export const registerLimiter = new FixedWindowLimiter({
  windowMs: REGISTER_WINDOW_MS,
  max: REGISTER_MAX_ATTEMPTS,
});

// KHQR payment endpoints (KHQR-D). Keys are the authenticated user's id (never
// an IP — the endpoints are session-gated), so each customer gets their own
// budget. The verify endpoint is the one the panel polls while a payment is
// pending; the generate endpoint is exercised on panel mount and on "new QR"
// requests. Both are kept generous enough for normal polling (one check every
// few seconds) while still capping runaway loops.
export const PAYMENT_VERIFY_WINDOW_MS = 60 * 1000;
export const PAYMENT_VERIFY_MAX = 30;
export const PAYMENT_GENERATE_WINDOW_MS = 10 * 60 * 1000;
export const PAYMENT_GENERATE_MAX = 20;

export const paymentVerifyLimiter = new FixedWindowLimiter({
  windowMs: PAYMENT_VERIFY_WINDOW_MS,
  max: PAYMENT_VERIFY_MAX,
});
export const paymentGenerateLimiter = new FixedWindowLimiter({
  windowMs: PAYMENT_GENERATE_WINDOW_MS,
  max: PAYMENT_GENERATE_MAX,
});
