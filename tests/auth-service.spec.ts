// Integration tests for the auth service layer against a throw-away SQLite
// database (real migrations applied, see tests/helpers/test-db.ts).

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { registerUser, authenticateUser } from "@/lib/services/auth";
import { hashPassword } from "@/lib/password";

let testDb: TestDatabase;

// `prisma migrate deploy` cold-starts the Prisma CLI, so allow more time.
beforeAll(() => {
  testDb = createTestDatabase();
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

describe("registerUser", () => {
  it("creates a CUSTOMER and returns a safe user (no password hash)", async () => {
    const user = await registerUser(
      { name: "Test User", email: "test@example.com", password: "Secret123" },
      testDb.client,
    );

    expect(user.role).toBe("CUSTOMER");
    expect(user.email).toBe("test@example.com");
    // The safe user DTO must never expose the password hash.
    expect(Object.keys(user)).not.toContain("passwordHash");

    // The stored hash must be bcrypt, never the plaintext.
    const stored = await testDb.client.user.findUnique({ where: { id: user.id } });
    expect(stored?.passwordHash).not.toBe("Secret123");
    expect(stored?.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it("rejects a duplicate email with a 409 error", async () => {
    const input = { name: "Dupe", email: "dupe@example.com", password: "Secret123" };
    await registerUser(input, testDb.client);
    await expect(registerUser(input, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects invalid registration details with a 400 error", async () => {
    await expect(
      registerUser({ name: "X", email: "bad", password: "Secret123" }, testDb.client),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it("never lets a caller choose a role (role is always CUSTOMER)", async () => {
    // Sending `role: "ADMIN"` is rejected outright by the strict schema.
    await expect(
      registerUser({ name: "Hax", email: "hax@example.com", password: "Secret123", role: "ADMIN" }, testDb.client),
    ).rejects.toMatchObject({ statusCode: 400 });

    const user = await registerUser(
      { name: "Hax", email: "hax@example.com", password: "Secret123" },
      testDb.client,
    );
    expect(user.role).toBe("CUSTOMER");
  });
});

describe("authenticateUser", () => {
  it("authenticates a registered customer with the correct password", async () => {
    const user = await authenticateUser({ email: "test@example.com", password: "Secret123" }, testDb.client);
    expect(user).not.toBeNull();
    expect(user?.email).toBe("test@example.com");
    expect(user?.role).toBe("CUSTOMER");
  });

  it("authenticates a seeded ADMIN account", async () => {
    const email = "admin@example.com";
    const password = "AdminPass123";
    await testDb.client.user.create({
      data: { email, name: "Admin", passwordHash: await hashPassword(password), role: "ADMIN" },
    });

    const user = await authenticateUser({ email, password }, testDb.client);
    expect(user?.role).toBe("ADMIN");
  });

  it("returns null for a wrong password", async () => {
    const user = await authenticateUser({ email: "test@example.com", password: "WrongPass1" }, testDb.client);
    expect(user).toBeNull();
  });

  it("returns null for an unknown email", async () => {
    const user = await authenticateUser({ email: "nobody@example.com", password: "Secret123" }, testDb.client);
    expect(user).toBeNull();
  });

  it("returns null for malformed input (generic failure, no details leaked)", async () => {
    const user = await authenticateUser({ email: "not-an-email", password: "" }, testDb.client);
    expect(user).toBeNull();
  });
});
