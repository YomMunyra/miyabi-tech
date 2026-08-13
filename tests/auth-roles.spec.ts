// Unit tests for the server-side authorization rules (CUSTOMER vs ADMIN).

import { describe, expect, it } from "vitest";
import { assertAdmin, assertAuthenticated, PublicUser } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";

const customer: PublicUser = { id: 1, email: "customer@example.com", name: "Customer", role: "CUSTOMER" };
const admin: PublicUser = { id: 2, email: "admin@example.com", name: "Admin", role: "ADMIN" };

describe("assertAuthenticated", () => {
  it("returns the user when authenticated", () => {
    expect(assertAuthenticated(customer)).toBe(customer);
  });

  it("throws UnauthorizedError (401) when there is no user", () => {
    expect(() => assertAuthenticated(null)).toThrow(UnauthorizedError);
    try {
      assertAuthenticated(null);
    } catch (error) {
      expect((error as UnauthorizedError).statusCode).toBe(401);
    }
  });
});

describe("assertAdmin", () => {
  it("allows an ADMIN", () => {
    expect(assertAdmin(admin)).toBe(admin);
  });

  it("throws ForbiddenError (403) for a CUSTOMER — hiding the UI is not enough", () => {
    expect(() => assertAdmin(customer)).toThrow(ForbiddenError);
    try {
      assertAdmin(customer);
    } catch (error) {
      expect((error as ForbiddenError).statusCode).toBe(403);
    }
  });
});
