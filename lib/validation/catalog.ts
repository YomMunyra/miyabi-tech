// Zod schemas for the product & category catalog.
//
// Used by the admin API route handlers and by the storefront listing page.
// Every public entry point validates input with these schemas before touching
// the database (docs/PROJECT_ARCHITECTURE.md §13). Schemas are `.strict()` so
// unknown fields — including role escalation attempts — are rejected outright.

import { z } from "zod";

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const name = z
  .string("Name must be a string.")
  .trim()
  .min(2, "Name must be at least 2 characters.")
  .max(200, "Name must be at most 200 characters.");

const slug = z
  .string("Slug must be a string.")
  .trim()
  .min(2, "Slug must be at least 2 characters.")
  .max(100, "Slug must be at most 100 characters.")
  .regex(slugPattern, "Slug may only contain lowercase letters, numbers and hyphens.");

// Optional description shared by categories (max 500) and products (max 2000).
function description(max: number) {
  return z
    .string()
    .trim()
    .max(max, `Description must be at most ${max} characters.`)
    .nullable()
    .optional();
}

export const categorySchema = z
  .object({
    name: name.max(100, "Name must be at most 100 characters."),
    slug: slug.optional(),
    description: description(500),
  })
  .strict();

export const categoryUpdateSchema = categorySchema.partial().strict();

const sku = z
  .string("SKU must be a string.")
  .trim()
  .min(2, "SKU must be at least 2 characters.")
  .max(50, "SKU must be at most 50 characters.");

const price = z.coerce
  .number("Price must be a number.")
  .positive("Price must be greater than zero.")
  .max(1_000_000, "Price is too large.");

const stock = z.coerce
  .number("Stock must be a number.")
  .int("Stock must be a whole number.")
  .min(0, "Stock cannot be negative.")
  .max(1_000_000, "Stock is too large.");

export const productCreateSchema = z
  .object({
    name,
    slug: slug.optional(),
    sku,
    description: description(2000),
    price,
    stock,
    isActive: z.boolean().default(true),
    categoryId: z.coerce.number().int().positive("Category is required."),
  })
  .strict();

export const productUpdateSchema = z
  .object({
    name,
    slug: slug.optional(),
    sku,
    description: description(2000),
    price,
    stock,
    isActive: z.boolean(),
    categoryId: z.coerce.number().int().positive("Category is required."),
  })
  .partial()
  .strict();

// Native GET form submission includes every control, so blank serialized
// fields (an untouched search box or price field serializes as "") must be
// normalized to `undefined` BEFORE the field validators run. Otherwise a
// blank "" would be coerced to 0 (min/max price → a zero-width price range)
// or fail the category slug regex, rejecting the whole query and dropping
// every filter. Non-empty values keep their existing validation untouched.
const blankToUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

// Query parameters for the storefront listing page / listProducts service.
// Values arrive as strings from the URL, so numeric/boolean fields are coerced.
export const productQuerySchema = z
  .object({
    q: z.preprocess(blankToUndefined, z.string().trim().max(100, "Search term is too long.").optional()),
    category: z.preprocess(blankToUndefined, slug.optional()),
    minPrice: z.preprocess(
      blankToUndefined,
      z.coerce.number().min(0, "Minimum price cannot be negative.").optional(),
    ),
    maxPrice: z.preprocess(
      blankToUndefined,
      z.coerce.number().min(0, "Maximum price cannot be negative.").optional(),
    ),
    inStock: z
      .string()
      .optional()
      .transform((value) => value === "true" || value === "1"),
    sort: z.preprocess(blankToUndefined, z.enum(["price-asc", "price-desc", "newest", "name"]).default("newest")),
    page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).default(1)),
    perPage: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(48).default(12)),
  })
  .strict();

export type CategoryInput = z.infer<typeof categorySchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductUpdateInput = z.infer<typeof productUpdateSchema>;
export type ProductQuery = z.infer<typeof productQuerySchema>;
export type SortKey = NonNullable<ProductQuery["sort"]>;
