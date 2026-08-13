// Unit tests for the signed session cookie (jose JWT, HS256).

import { beforeAll, describe, expect, it } from "vitest";
import { SignJWT } from "jose";
import {
  SESSION_TTL_SECONDS,
  SessionPayload,
  signSessionToken,
  verifySessionToken,
} from "@/lib/session";

const TEST_SECRET = "test-auth-secret-0123456789abcdef0123456789abcdef";

beforeAll(() => {
  process.env["AUTH_SECRET"] = TEST_SECRET;
});

function payload(): SessionPayload {
  return { sub: "42", role: "CUSTOMER", jti: "abc-123" };
}

describe("signSessionToken / verifySessionToken", () => {
  it("round-trips a valid payload", async () => {
    const token = await signSessionToken(payload());
    const verified = await verifySessionToken(token);
    expect(verified).toEqual(payload());
  });

  it("returns null for a missing token", async () => {
    expect(await verifySessionToken(undefined)).toBeNull();
    expect(await verifySessionToken("")).toBeNull();
  });

  it("returns null for a tampered token", async () => {
    const token = await signSessionToken(payload());
    // Replace the signature segment entirely. (Flipping only the final
    // character is unreliable — base64url padding bits can leave the decoded
    // signature unchanged, so verification would still pass.)
    const [header, body] = token.split(".");
    const tampered = `${header}.${body}.${"x".repeat(20)}`;
    expect(await verifySessionToken(tampered)).toBeNull();
  });

  it("returns null for a token signed with a different secret", async () => {
    const otherSecret = new TextEncoder().encode("another-secret-that-is-long-enough-000");
    const token = await new SignJWT(payload())
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(SESSION_TTL_SECONDS)
      .sign(otherSecret);
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("returns null for an expired token", async () => {
    const secret = new TextEncoder().encode(TEST_SECRET);
    const expired = await new SignJWT(payload())
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(-60) // already in the past
      .sign(secret);
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it("rejects a payload with an unknown role", async () => {
    const secret = new TextEncoder().encode(TEST_SECRET);
    const token = await new SignJWT({ sub: "42", role: "SUPERUSER", jti: "x" })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime(SESSION_TTL_SECONDS)
      .sign(secret);
    expect(await verifySessionToken(token)).toBeNull();
  });

  it("throws a helpful error when AUTH_SECRET is missing or too short", async () => {
    const previous = process.env["AUTH_SECRET"];
    process.env["AUTH_SECRET"] = "short";
    await expect(signSessionToken(payload())).rejects.toThrow(/AUTH_SECRET/);
    process.env["AUTH_SECRET"] = previous;
  });
});
