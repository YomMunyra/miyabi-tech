// Unit tests for the Phase 10 rate limiter.
//
// The limiter is tested with an injectable fake clock (and, where relevant, an
// injectable store) so behaviour is deterministic and independent of wall time.

import { describe, expect, it } from "vitest";
import { FixedWindowLimiter, MapRateLimitStore, clientIpFrom } from "@/lib/rate-limit";

function makeClock() {
  let t = 0;
  return {
    now: () => t,
    advance: (ms: number) => {
      t += ms;
    },
  };
}

describe("FixedWindowLimiter", () => {
  it("allows up to `max` attempts within a window, then blocks", () => {
    const clock = makeClock();
    const limiter = new FixedWindowLimiter({ windowMs: 1000, max: 3, now: clock.now });

    expect(limiter.consume("a")).toBe(true);
    expect(limiter.consume("a")).toBe(true);
    expect(limiter.consume("a")).toBe(true);
    expect(limiter.consume("a")).toBe(false);
    expect(limiter.attempts("a")).toBe(3);
  });

  it("tracks keys independently", () => {
    const clock = makeClock();
    const limiter = new FixedWindowLimiter({ windowMs: 1000, max: 1, now: clock.now });

    expect(limiter.consume("x")).toBe(true);
    expect(limiter.consume("x")).toBe(false);
    // A different key has its own untouched budget.
    expect(limiter.consume("y")).toBe(true);
  });

  it("resets its budget when the window rolls over", () => {
    const clock = makeClock();
    const limiter = new FixedWindowLimiter({ windowMs: 1000, max: 1, now: clock.now });

    expect(limiter.consume("a")).toBe(true);
    expect(limiter.consume("a")).toBe(false);
    expect(limiter.attempts("a")).toBe(1);

    clock.advance(1001);

    expect(limiter.consume("a")).toBe(true);
    expect(limiter.attempts("a")).toBe(1);
  });

  it("returns zero attempts after the window has expired", () => {
    const clock = makeClock();
    const limiter = new FixedWindowLimiter({ windowMs: 1000, max: 3, now: clock.now });

    limiter.consume("a");
    limiter.consume("a");
    clock.advance(1500);
    expect(limiter.attempts("a")).toBe(0);
  });

  it("uses the injected store so state can be inspected", () => {
    const store = new MapRateLimitStore();
    const clock = makeClock();
    const limiter = new FixedWindowLimiter({ windowMs: 1000, max: 2, now: clock.now, store });

    limiter.consume("a");
    expect(store.get("a")?.count).toBe(1);
    limiter.consume("a");
    expect(store.get("a")?.count).toBe(2);
  });

  it("defaults to the real clock for production use", () => {
    const limiter = new FixedWindowLimiter({ windowMs: 1000, max: 1 });
    expect(limiter.consume("a")).toBe(true);
  });
});

describe("clientIpFrom", () => {
  it("reads the first x-forwarded-for entry (the client, not the proxies)", () => {
    const request = { headers: new Headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1, 10.0.0.2" }) };
    expect(clientIpFrom(request)).toBe("203.0.113.5");
  });

  it("falls back to x-real-ip when x-forwarded-for is absent", () => {
    const request = { headers: new Headers({ "x-real-ip": "198.51.100.7" }) };
    expect(clientIpFrom(request)).toBe("198.51.100.7");
  });

  it("falls back to a shared unknown bucket when no IP headers exist", () => {
    const request = { headers: new Headers() };
    expect(clientIpFrom(request)).toBe("unknown");
  });

  it("does not return an empty string for an empty x-forwarded-for", () => {
    const request = { headers: new Headers({ "x-forwarded-for": "" }) };
    expect(clientIpFrom(request)).toBe("unknown");
  });
});
