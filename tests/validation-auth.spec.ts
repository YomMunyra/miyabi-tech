// Unit tests for the Zod auth validation schemas.

import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "@/lib/validation/auth";

describe("registerSchema", () => {
  it("accepts valid registration details", () => {
    const result = registerSchema.safeParse({ name: "Jane Doe", email: "Jane@Example.com ", password: "Secret123" });
    expect(result.success).toBe(true);
    if (result.success) {
      // Email is normalized (trimmed + lowercased) and name trimmed.
      expect(result.data.email).toBe("jane@example.com");
      expect(result.data.name).toBe("Jane Doe");
    }
  });

  it("rejects a name that is too short", () => {
    const result = registerSchema.safeParse({ name: "J", email: "jane@example.com", password: "Secret123" });
    expect(result.success).toBe(false);
  });

  it("rejects an invalid email", () => {
    const result = registerSchema.safeParse({ name: "Jane", email: "not-an-email", password: "Secret123" });
    expect(result.success).toBe(false);
  });

  it("rejects a password that is too short", () => {
    const result = registerSchema.safeParse({ name: "Jane", email: "jane@example.com", password: "Short1" });
    expect(result.success).toBe(false);
  });

  it("rejects a password without a letter", () => {
    const result = registerSchema.safeParse({ name: "Jane", email: "jane@example.com", password: "12345678" });
    expect(result.success).toBe(false);
  });

  it("rejects a password without a number", () => {
    const result = registerSchema.safeParse({ name: "Jane", email: "jane@example.com", password: "abcdefgh" });
    expect(result.success).toBe(false);
  });

  it("rejects unknown fields such as role (prevents ADMIN registration)", () => {
    const result = registerSchema.safeParse({
      name: "Jane",
      email: "jane@example.com",
      password: "Secret123",
      role: "ADMIN",
    });
    expect(result.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("accepts email and password", () => {
    expect(loginSchema.safeParse({ email: "jane@example.com", password: "secret" }).success).toBe(true);
  });

  it("rejects a missing password", () => {
    expect(loginSchema.safeParse({ email: "jane@example.com" }).success).toBe(false);
  });

  it("rejects an invalid email", () => {
    expect(loginSchema.safeParse({ email: "nope", password: "secret" }).success).toBe(false);
  });

  it("rejects unknown fields", () => {
    expect(loginSchema.safeParse({ email: "jane@example.com", password: "secret", admin: true }).success).toBe(false);
  });
});
