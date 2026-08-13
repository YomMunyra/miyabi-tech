// GET /api/csrf — issues the CSRF token for this browser session.
//
// Sets the `csrf_token` cookie (if not already present) and returns the same
// value so the client can echo it back via the `X-CSRF-Token` header on
// state-changing requests. See lib/csrf.ts for the full scheme.

import { NextResponse } from "next/server";
import { getOrCreateCsrfToken } from "@/lib/csrf";

export async function GET() {
  const csrfToken = await getOrCreateCsrfToken();
  return NextResponse.json({ csrfToken });
}
