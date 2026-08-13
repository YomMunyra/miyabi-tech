// Turns a human-readable name into a URL slug: "Graphics Cards" -> "graphics-cards".
// Used by the catalog services when no explicit slug is supplied on create.

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}
