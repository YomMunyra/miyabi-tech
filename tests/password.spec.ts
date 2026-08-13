// Unit tests for password hashing (bcryptjs).

import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/password";

describe("hashPassword / verifyPassword", () => {
  it("produces a salted bcrypt hash, not the plaintext", async () => {
    const hash = await hashPassword("MiyabiDev1!");
    expect(hash).not.toBe("MiyabiDev1!");
    expect(hash).toMatch(/^\$2[aby]\$/);
  });

  it("verifies the correct password", async () => {
    const hash = await hashPassword("correct-horse-battery9");
    expect(await verifyPassword("correct-horse-battery9", hash)).toBe(true);
  });

  it("rejects a wrong password", async () => {
    const hash = await hashPassword("correct-password");
    expect(await verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("returns false (never throws) for a malformed stored hash", async () => {
    expect(await verifyPassword("anything", "not-a-bcrypt-hash")).toBe(false);
  });

  it("produces a different hash each time (unique salt)", async () => {
    const a = await hashPassword("same-password");
    const b = await hashPassword("same-password");
    expect(a).not.toBe(b);
  });
});
