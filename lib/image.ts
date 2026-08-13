// Server-only helper for product images.
//
// The seed records an image URL for every product, but the actual image files
// are created later (Phase 9 file uploads). This helper lets pages render a
// styled placeholder instead of a broken <img> when the file is missing.
// It uses node:fs, so it must only be called from Server Components.

import { existsSync } from "node:fs";
import { join } from "node:path";

export function isPublicAsset(url: string): boolean {
  if (!url || !url.startsWith("/")) return false;
  try {
    return existsSync(join(process.cwd(), "public", url));
  } catch {
    return false;
  }
}
