// Integration tests for the category service against a throw-away SQLite
// database (real migrations applied, see tests/helpers/test-db.ts).

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import {
  createCategory,
  deleteCategory,
  getCategoryBySlug,
  listCategories,
  listCategoryPreviews,
  updateCategory,
} from "@/lib/services/categories";

let testDb: TestDatabase;

// `prisma migrate deploy` cold-starts the Prisma CLI, so allow more time.
beforeAll(() => {
  testDb = createTestDatabase();
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

describe("category service", () => {
  it("creates a category and auto-generates a slug from the name", async () => {
    const category = await createCategory({ name: "Graphics Cards", description: "GPUs" }, testDb.client);
    expect(category.slug).toBe("graphics-cards");
    expect(category.name).toBe("Graphics Cards");
    expect(category.productCount).toBe(0);
  });

  it("uses an explicitly supplied slug", async () => {
    const category = await createCategory({ name: "RAM", slug: "memory", description: null }, testDb.client);
    expect(category.slug).toBe("memory");
  });

  it("rejects duplicate slugs with a 409 error", async () => {
    await expect(
      createCategory({ name: "Graphics 2", slug: "graphics-cards" }, testDb.client),
    ).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects invalid input with a 400 error", async () => {
    await expect(createCategory({ name: "X" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("lists categories ordered by name with product counts", async () => {
    const categories = await listCategories(testDb.client);
    expect(categories.length).toBeGreaterThanOrEqual(2);
    expect(categories.map((c) => c.slug)).toEqual(["graphics-cards", "memory"]);
    expect(categories[0].productCount).toBe(0);
  });

  it("updates a category name and description", async () => {
    const category = await createCategory({ name: "Old Name" }, testDb.client);
    const updated = await updateCategory(category.id, { name: "New Name", description: "A description" }, testDb.client);
    expect(updated.name).toBe("New Name");
    expect(updated.description).toBe("A description");
  });

  it("throws a 404 when updating a missing category", async () => {
    await expect(updateCategory(99999, { name: "Nope" }, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("deletes an empty category", async () => {
    const category = await createCategory({ name: "Temporary" }, testDb.client);
    await deleteCategory(category.id, testDb.client);
    await expect(getCategoryBySlug("temporary", testDb.client)).resolves.toBeNull();
  });

  it("refuses to delete a category that still has products (409)", async () => {
    const category = await createCategory({ name: "Busy Category" }, testDb.client);
    await testDb.client.product.create({
      data: {
        name: "A Product",
        slug: "a-product",
        sku: "SKU-BUSY-1",
        price: 10,
        stock: 5,
        isActive: true,
        categoryId: category.id,
      },
    });

    await expect(deleteCategory(category.id, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
    await expect(getCategoryBySlug("busy-category", testDb.client)).resolves.not.toBeNull();
  });
});

describe("listCategoryPreviews", () => {
  it("exposes the primary image of the category's first active product", async () => {
    const category = await createCategory({ name: "Preview Cats", description: null }, testDb.client);
    await testDb.client.product.create({
      data: {
        name: "Preview GPU",
        slug: "preview-gpu",
        sku: "SKU-PREVIEW-1",
        price: 10,
        stock: 5,
        isActive: true,
        categoryId: category.id,
        images: {
          create: { url: "/images/products/preview-gpu.jpg", alt: "Preview GPU", sortOrder: 0, isPrimary: true },
        },
      },
    });

    const previews = await listCategoryPreviews(testDb.client);
    const row = previews.find((c) => c.id === category.id);
    expect(row?.previewImageUrl).toBe("/images/products/preview-gpu.jpg");
    expect(row?.previewImageAlt).toBe("Preview GPU");
    expect(row?.productCount).toBe(1);
  });

  it("has a null preview image for a category with no active products", async () => {
    const category = await createCategory({ name: "Empty Preview Cats", description: null }, testDb.client);
    const previews = await listCategoryPreviews(testDb.client);
    const row = previews.find((c) => c.id === category.id);
    expect(row?.previewImageUrl).toBeNull();
    expect(row?.previewImageAlt).toBeNull();
  });
});
