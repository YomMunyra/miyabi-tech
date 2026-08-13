// GET /api/auth/me — returns the signed-in user (or 401).
//
// Demonstrates the `requireUser` helper in a route handler: any future
// authenticated API can call it and trust the result, because it re-checks
// the session cookie and the database server-side.

import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth";
import { toSafeError } from "@/lib/errors";

export async function GET() {
  try {
    const user = await requireUser();
    return NextResponse.json({ user });
  } catch (error) {
    const safe = toSafeError(error, "Not authenticated.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
