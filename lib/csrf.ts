// CSRF protection — double-submit cookie pattern.
//
// State-changing requests (POST/PUT/PATCH/DELETE) to /api/** must include the
// CSRF token in the `X-CSRF-Token` header. The server compares that value
// against the `csrf_token` cookie it originally issued:
//
//   1. The client fetches GET /api/csrf once per page load; the server
//      generates a random token, stores it in a SameSite cookie and returns
//      the same value in the JSON body.
//   2. The client sends the token back as the `X-CSRF-Token` header on every
//      state-changing fetch.
//   3. proxy.ts checks this at the boundary, and route handlers re-verify it
//      (defense in depth).
//
// A cross-site attacker cannot read the cookie or the JSON response (SameSite
// + same-origin policy), so it cannot forge the header. This is the
// milestone-appropriate scheme described in docs/PROJECT_ARCHITECTURE.md §9.

import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";

export const CSRF_COOKIE = "csrf_token";
export const CSRF_HEADER = "x-csrf-token";
export const CSRF_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export function generateCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

type CsrfCookieOptions = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

export function csrfCookieOptions(): CsrfCookieOptions {
  return {
    httpOnly: true,
    // Cookie-based auth would otherwise expose /api mutations to CSRF; the
    // cookie is signed by nothing but guarded by SameSite + double-submit.
    secure: process.env["NODE_ENV"] === "production",
    sameSite: "lax",
    path: "/",
    maxAge: CSRF_TTL_SECONDS,
  };
}

// Constant-time string comparison so a timing side-channel cannot leak
// whether prefixes match.
export function safeEqual(a: string | null | undefined, b: string | null | undefined): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a), Buffer.from(b));
}

// Returns the current token (creating and cookie-setting it on first visit).
// Used by the GET /api/csrf route handler.
export async function getOrCreateCsrfToken(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(CSRF_COOKIE)?.value;
  if (existing) return existing;

  const token = generateCsrfToken();
  cookieStore.set(CSRF_COOKIE, token, csrfCookieOptions());
  return token;
}

// Verifies that the `X-CSRF-Token` header matches the `csrf_token` cookie.
// Accepts a NextRequest so it works both in proxy.ts and in route handlers.
export async function verifyCsrf(request: NextRequest): Promise<boolean> {
  const cookieToken = request.cookies.get(CSRF_COOKIE)?.value;
  const headerToken = request.headers.get(CSRF_HEADER);
  return safeEqual(cookieToken, headerToken);
}
