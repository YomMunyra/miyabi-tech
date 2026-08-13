// PATCH / DELETE /api/admin/images/[imageId] — set the primary product image
// and remove an image (admin only). Guards: CSRF + server-side ADMIN role. The
// primary/sort-order invariants are maintained in the service transaction
// (deleting the primary promotes the next image).

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { setPrimaryImage, deleteImage } from "@/lib/services/uploads";
import { toSafeError } from "@/lib/errors";

function parseId(value: string): number | null {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ imageId: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const imageId = parseId((await params).imageId);
    if (imageId === null) {
      return NextResponse.json({ error: "Invalid image id." }, { status: 400 });
    }

    const images = await setPrimaryImage(imageId);
    return NextResponse.json({ images });
  } catch (error) {
    const safe = toSafeError(error, "Could not update the image.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ imageId: string }> }) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const imageId = parseId((await params).imageId);
    if (imageId === null) {
      return NextResponse.json({ error: "Invalid image id." }, { status: 400 });
    }

    const images = await deleteImage(imageId);
    return NextResponse.json({ images });
  } catch (error) {
    const safe = toSafeError(error, "Could not delete the image.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
