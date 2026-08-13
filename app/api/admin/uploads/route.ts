// POST /api/admin/uploads — product image upload (admin only).
//
// Guards: CSRF + server-side ADMIN role, product existence, and the file is
// validated by MAGIC BYTES (lib/image.ts) — size ceiling + known image
// signature. The stored file name is a server-generated UUID; the client's
// file name and MIME type are never trusted. Files land in
// public/uploads/products (git-ignored) and each upload creates a ProductImage
// row (first image of a product becomes the primary).

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyCsrf } from "@/lib/csrf";
import { requireAdmin } from "@/lib/auth";
import { uploadProductImage } from "@/lib/services/uploads";
import { assertUploadSize } from "@/lib/image";
import { toSafeError } from "@/lib/errors";

function parseId(value: string | null): number | null {
  if (value === null) return null;
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function POST(request: NextRequest) {
  try {
    if (!(await verifyCsrf(request))) {
      return NextResponse.json({ error: "Invalid or missing CSRF token." }, { status: 403 });
    }
    await requireAdmin();

    const form = await request.formData().catch(() => null);
    const file = form?.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Please attach an image file." }, { status: 400 });
    }

    const productId = parseId(typeof form?.get("productId") === "string" ? (form.get("productId") as string) : null);
    if (productId === null) {
      return NextResponse.json({ error: "Invalid product id." }, { status: 400 });
    }

    // Reject an oversized upload from its declared size BEFORE buffering the
    // bytes into memory (the magic-byte check still re-validates after read).
    assertUploadSize(file.size);

    const bytes = new Uint8Array(await file.arrayBuffer());
    const result = await uploadProductImage(productId, bytes);
    return NextResponse.json({ image: result.image, images: result.images });
  } catch (error) {
    const safe = toSafeError(error, "Could not upload the image.");
    return NextResponse.json({ error: safe.message }, { status: safe.statusCode });
  }
}
