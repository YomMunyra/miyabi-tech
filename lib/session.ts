// Session management for Miyabi Tech.
//
// Stateless sessions: a signed JWT (HS256, via `jose`) is stored in an
// HttpOnly, SameSite=Lax cookie. The payload contains only the minimum data
// needed to authorize a request — user id, role and a random session id —
// and expires after a fixed TTL. It never contains the password hash or any
// other sensitive data (docs/PROJECT_ARCHITECTURE.md §9).
//
// Server-only module: `next/headers` cookies can only be used inside Server
// Components, Route Handlers and Server Functions.

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import type { NextRequest } from "next/server";
import type { Role } from "@/app/generated/prisma/enums";

export const SESSION_COOKIE = "session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const SESSION_TTL_MS = SESSION_TTL_SECONDS * 1000;

export type SessionPayload = {
  // JWT standard `sub` claim — the user id as a string (required by `jose`).
  sub: string;
  role: Role;
  // Random per-session identifier so each login creates a distinct session.
  jti: string;
};

// HS256 requires a key of at least 32 bytes. Fail loudly with a helpful
// message instead of producing sessions nobody can verify.
function getSecretKey(): Uint8Array {
  const secret = process.env["AUTH_SECRET"];
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET must be set to at least 32 characters (see .env.example).");
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setJti(payload.jti)
    .setExpirationTime(new Date(Date.now() + SESSION_TTL_MS))
    .sign(getSecretKey());
}

// Returns the verified payload, or null for a missing/expired/tampered token.
export async function verifySessionToken(token: string | undefined | null): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string" || typeof payload.jti !== "string" || typeof payload.role !== "string") {
      return null;
    }
    if (payload.role !== "CUSTOMER" && payload.role !== "ADMIN") return null;
    return { sub: payload.sub, role: payload.role, jti: payload.jti };
  } catch {
    return null;
  }
}

export type SessionCookieOptions = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
  maxAge: number;
};

export function sessionCookieOptions(): SessionCookieOptions {
  return {
    httpOnly: true,
    // Secure is only set over HTTPS (i.e. in production) so local HTTP dev works.
    secure: process.env["NODE_ENV"] === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export async function createSessionCookie(user: { id: number; role: Role }): Promise<void> {
  const token = await signSessionToken({ sub: String(user.id), role: user.role, jti: randomUUID() });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

// Variant used by proxy.ts, which receives a NextRequest instead of running
// inside a request context. Reads the cookie directly off the incoming request.
export function getSessionFromRequest(request: NextRequest): Promise<SessionPayload | null> {
  return verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
}
