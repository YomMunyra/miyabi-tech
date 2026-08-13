// GET /api/admin/customers — admin customer list (admin only). Returns only
// safe, selected fields; `passwordHash` is never read from the database, so it
// cannot leak to the client.

import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listCustomers } from "@/lib/services/admin-customers";
import { toSafeError } from "@/lib/errors";

export async function GET() {
  try {
    await requireAdmin();
    const customers = await listCustomers();
    return NextResponse.json({ customers });
  } catch (error) {
    const safe = toSafeError(error, "Could not load the customers.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
