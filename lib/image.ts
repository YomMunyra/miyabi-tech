// Server-only helpers for product images.
//
// - `isPublicAsset` lets pages render a styled placeholder instead of a broken
//   <img> when an image file is missing (the seed records URLs whose files are
//   created by Phase 9 uploads). Uses node:fs, so it must only be called from
//   Server Components.
// - Upload validation (Phase 9): a file is only accepted when its actual bytes
//   match a known image signature (PNG/JPEG/GIF/WebP). Content type sniffing by
//   magic bytes — never the file name or client MIME type — is the security
//   boundary, so a renamed `.exe` is rejected. Stored names are generated as
//   UUIDs by the upload service; a user-controlled file name never reaches disk.

import { existsSync } from "node:fs";
import { join } from "node:path";
import { AppError } from "@/lib/errors";

// Defense-in-depth path check: only plain absolute URLs within the public
// directory are ever probed. `isPublicAsset` resolves `public + url`, so a
// URL containing `..` (or an otherwise non-absolute path) could otherwise
// escape the web root. URLs are stored by the seed (`/images/...`) and by the
// upload service (`/uploads/products/<uuid>.<ext>`), both of which pass.
export function isSafePublicAssetUrl(url: string): boolean {
  if (!url || !url.startsWith("/")) return false;
  if (url.includes("\\")) return false;
  if (url.split("/").includes("..")) return false;
  return true;
}

export function isPublicAsset(url: string): boolean {
  if (!isSafePublicAssetUrl(url)) return false;
  try {
    return existsSync(join(process.cwd(), "public", url));
  } catch {
    return false;
  }
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

// Throws a 400 AppError when a declared file size exceeds the upload ceiling.
// Shared by the upload route (which checks `file.size` BEFORE buffering any
// bytes — Phase 10 hardening) and by `validateImageUpload` (which checks the
// already-read buffer), so the size rule and its message live in one place.
export function assertUploadSize(size: number): void {
  if (size > MAX_UPLOAD_BYTES) {
    throw new AppError(`Image is too large. The maximum size is ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB.`, 400);
  }
}

export type ImageFileType = { mime: string; ext: string };

// Detects an image type from the leading bytes. Returns null when the buffer
// does not start with a known signature.
export function detectImageType(buffer: Uint8Array): ImageFileType | null {
  const has = (...bytes: number[]) => bytes.every((byte, index) => buffer[index] === byte);
  if (has(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  if (has(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (has(0x47, 0x49, 0x46, 0x38)) return { mime: "image/gif", ext: "gif" };
  // WebP: "RIFF" at offset 0 and "WEBP" at offset 8.
  if (
    has(0x52, 0x49, 0x46, 0x46) &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mime: "image/webp", ext: "webp" };
  }
  return null;
}

// Validates an uploaded file: size ceiling plus magic-byte signature. Throws a
// 400 AppError for an oversized or unrecognized file.
export function validateImageUpload(buffer: Uint8Array): ImageFileType {
  if (buffer.byteLength === 0) {
    throw new AppError("Please choose an image to upload.", 400);
  }
  assertUploadSize(buffer.byteLength);
  const type = detectImageType(buffer);
  if (!type) {
    throw new AppError("Unsupported file type. Upload a PNG, JPEG, GIF or WebP image.", 400);
  }
  return type;
}
