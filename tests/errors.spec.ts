// Phase 2 unit tests — error-handling foundation.
//
// These keep the `npm run test` script honest while the app has no features
// yet. A full test suite (auth, cart, checkout, etc.) arrives in later phases.

import { describe, expect, it } from "vitest";
import {
  AppError,
  ForbiddenError,
  NotFoundError,
  toSafeError,
  UnauthorizedError,
} from "@/lib/errors";

describe("toSafeError", () => {
  it("returns AppError instances unchanged", () => {
    const err = new NotFoundError("no cart");
    expect(toSafeError(err)).toBe(err);
  });

  it("passes through typed status codes", () => {
    expect(toSafeError(new UnauthorizedError()).statusCode).toBe(401);
    expect(toSafeError(new ForbiddenError()).statusCode).toBe(403);
    expect(toSafeError(new NotFoundError()).statusCode).toBe(404);
  });

  it("maps unknown errors to a safe 500 with a generic message", () => {
    const safe = toSafeError(new Error("secret: SELECT * FROM users --"));
    expect(safe).toBeInstanceOf(AppError);
    expect(safe.statusCode).toBe(500);
    expect(safe.message).not.toContain("SELECT");
    expect(safe.message).toBe("Something went wrong");
  });

  it("uses a custom fallback message when provided", () => {
    const safe = toSafeError(new Error("raw"), "Checkout failed");
    expect(safe.message).toBe("Checkout failed");
  });
});