// Unit tests for the double-submit-cookie CSRF protection.

import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  CSRF_COOKIE,
  CSRF_HEADER,
  generateCsrfToken,
  safeEqual,
  verifyCsrf,
} from "@/lib/csrf";

function csrfRequest(cookieToken: string | undefined, headerToken: string | undefined): NextRequest {
  const headers = new Headers();
  if (cookieToken) headers.set("cookie", `${CSRF_COOKIE}=${cookieToken}`);
  if (headerToken) headers.set(CSRF_HEADER, headerToken);
  return new NextRequest("http://localhost/api/auth/login", { method: "POST", headers });
}

describe("generateCsrfToken", () => {
  it("produces a long random hex token", () => {
    const token = generateCsrfToken();
    expect(token).toMatch(/^[0-9a-f]{64}$/);
    expect(token).not.toBe(generateCsrfToken());
  });
});

describe("safeEqual", () => {
  it("returns true only for exact, same-length strings", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
    expect(safeEqual(undefined, "abc")).toBe(false);
    expect(safeEqual("abc", undefined)).toBe(false);
    expect(safeEqual(undefined, undefined)).toBe(false);
  });
});

describe("verifyCsrf", () => {
  it("accepts a request whose header matches the cookie", async () => {
    const token = generateCsrfToken();
    expect(await verifyCsrf(csrfRequest(token, token))).toBe(true);
  });

  it("rejects a mismatched header", async () => {
    const request = csrfRequest(generateCsrfToken(), generateCsrfToken());
    expect(await verifyCsrf(request)).toBe(false);
  });

  it("rejects a missing header", async () => {
    const request = csrfRequest(generateCsrfToken(), undefined);
    expect(await verifyCsrf(request)).toBe(false);
  });

  it("rejects a missing cookie", async () => {
    const request = csrfRequest(undefined, generateCsrfToken());
    expect(await verifyCsrf(request)).toBe(false);
  });
});
