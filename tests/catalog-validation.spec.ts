// Unit tests for the catalog Zod schemas (categories, products, query params).

import { describe, expect, it } from "vitest";
import {
  categorySchema,
  categoryUpdateSchema,
  productCreateSchema,
  productQuerySchema,
  productUpdateSchema,
} from "@/lib/validation/catalog";

describe("categorySchema", () => {
  it("accepts a valid category (slug auto-generated from name)", () => {
    const result = categorySchema.safeParse({ name: "Graphics Cards", description: "GPUs" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.slug).toBeUndefined();
      expect(result.data.description).toBe("GPUs");
    }
  });

  it("accepts an explicit valid slug", () => {
    const result = categorySchema.safeParse({ name: "Memory", slug: "memory-kits", description: null });
    expect(result.success).toBe(true);
  });

  it("rejects a name that is too short", () => {
    expect(categorySchema.safeParse({ name: "X" }).success).toBe(false);
  });

  it("rejects an invalid slug (uppercase, spaces, special chars)", () => {
    expect(categorySchema.safeParse({ name: "A", slug: "UPPER CASE!" }).success).toBe(false);
    expect(categorySchema.safeParse({ name: "A", slug: "-leading" }).success).toBe(false);
  });

  it("rejects unknown fields (strict)", () => {
    expect(categorySchema.safeParse({ name: "Valid", role: "ADMIN" }).success).toBe(false);
  });

  it("allows partial updates via categoryUpdateSchema", () => {
    expect(categoryUpdateSchema.safeParse({ name: "Renamed" }).success).toBe(true);
    expect(categoryUpdateSchema.safeParse({ description: "New desc" }).success).toBe(true);
    expect(categoryUpdateSchema.safeParse({ name: "Renamed", hacker: 1 }).success).toBe(false);
  });
});

describe("productCreateSchema", () => {
  const base = { name: "RTX 5080", sku: "GPU-5080", price: "1999.99", stock: "14", categoryId: "1" };

  it("accepts valid input and coerces numbers", () => {
    const result = productCreateSchema.safeParse(base);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.price).toBe(1999.99);
      expect(result.data.stock).toBe(14);
      expect(result.data.categoryId).toBe(1);
      expect(result.data.isActive).toBe(true);
      expect(result.data.slug).toBeUndefined();
    }
  });

  it("rejects a negative price", () => {
    expect(productCreateSchema.safeParse({ ...base, price: "-1" }).success).toBe(false);
  });

  it("rejects a zero price", () => {
    expect(productCreateSchema.safeParse({ ...base, price: "0" }).success).toBe(false);
  });

  it("rejects fractional stock", () => {
    expect(productCreateSchema.safeParse({ ...base, stock: "2.5" }).success).toBe(false);
  });

  it("rejects negative stock", () => {
    expect(productCreateSchema.safeParse({ ...base, stock: "-3" }).success).toBe(false);
  });

  it("rejects unknown fields (strict) — including role escalation", () => {
    expect(productCreateSchema.safeParse({ ...base, role: "ADMIN" }).success).toBe(false);
  });
});

describe("productUpdateSchema", () => {
  it("allows partial updates", () => {
    expect(productUpdateSchema.safeParse({ name: "Renamed" }).success).toBe(true);
    expect(productUpdateSchema.safeParse({ price: "49.99" }).success).toBe(true);
  });

  it("coerces price when provided", () => {
    const result = productUpdateSchema.safeParse({ price: "49.99" });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.price).toBe(49.99);
  });

  it("rejects unknown fields (strict)", () => {
    expect(productUpdateSchema.safeParse({ name: "Renamed", hacker: 1 }).success).toBe(false);
  });
});

describe("productQuerySchema", () => {
  it("applies defaults for empty input", () => {
    const result = productQuerySchema.safeParse({});
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(1);
      expect(result.data.perPage).toBe(12);
      expect(result.data.sort).toBe("newest");
      expect(result.data.inStock).toBe(false);
      expect(result.data.minPrice).toBeUndefined();
    }
  });

  it("coerces string numbers and enforces perPage bounds", () => {
    const result = productQuerySchema.safeParse({ page: "3", perPage: "24" });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.page).toBe(3);
      expect(result.data.perPage).toBe(24);
    }
    // Values outside the allowed range are rejected, not clamped.
    expect(productQuerySchema.safeParse({ perPage: "999" }).success).toBe(false);
    expect(productQuerySchema.safeParse({ perPage: "0" }).success).toBe(false);
  });

  it("parses the inStock flag from form values", () => {
    expect(productQuerySchema.safeParse({ inStock: "true" }).data?.inStock).toBe(true);
    expect(productQuerySchema.safeParse({ inStock: "1" }).data?.inStock).toBe(true);
    expect(productQuerySchema.safeParse({ inStock: "false" }).data?.inStock).toBe(false);
    expect(productQuerySchema.safeParse({}).data?.inStock).toBe(false);
  });

  it("rejects an invalid sort value", () => {
    expect(productQuerySchema.safeParse({ sort: "popular" }).success).toBe(false);
  });

  it("rejects a negative page", () => {
    expect(productQuerySchema.safeParse({ page: "-1" }).success).toBe(false);
  });

  it("rejects unknown query keys (strict)", () => {
    expect(productQuerySchema.safeParse({ hacker: "1" }).success).toBe(false);
  });
});
