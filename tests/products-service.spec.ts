// Integration tests for the product service against a throw-away SQLite
// database (real migrations applied, see tests/helpers/test-db.ts).

import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import {
  createProduct,
  deleteProduct,
  getProductBySlug,
  listProducts,
  listProductsBySlugs,
  updateProduct,
} from "@/lib/services/products";
import { Prisma } from "@/app/generated/prisma/client";

let testDb: TestDatabase;

beforeAll(async () => {
  testDb = createTestDatabase();
  // Shared fixture categories used by the product tests.
  await testDb.client.category.createMany({
    data: [
      { name: "Graphics Cards", slug: "graphics-cards", description: "GPUs" },
      { name: "Storage", slug: "storage", description: "SSDs" },
    ],
  });
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

async function seedProduct(overrides: Record<string, unknown> = {}) {
  return createProduct(
    {
      name: "RTX 5080",
      sku: "GPU-RTX5080",
      price: "1999.99",
      stock: 14,
      categoryId: 1,
      ...overrides,
    },
    testDb.client,
  );
}

describe("createProduct", () => {
  it("creates a product with auto-generated slug and Decimal price", async () => {
    const product = await seedProduct();
    expect(product.slug).toBe("rtx-5080");
    expect(product.price instanceof Prisma.Decimal).toBe(true);
    expect(product.price.toString()).toBe("1999.99");
    expect(product.category.slug).toBe("graphics-cards");
  });

  it("rejects a duplicate SKU with 409", async () => {
    await expect(seedProduct({ name: "RTX 5080 Dupe", sku: "GPU-RTX5080" })).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects a duplicate slug with 409", async () => {
    await expect(seedProduct({ name: "RTX 5080", sku: "GPU-ANOTHER" })).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects an unknown category with 400", async () => {
    await expect(seedProduct({ categoryId: 9999 })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects invalid input with 400", async () => {
    await expect(seedProduct({ price: "-5" })).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("listProducts", () => {
  beforeEach(async () => {
    // Reset and seed a stable set of products for each test.
    await testDb.client.product.deleteMany();
    await seedProduct({ sku: "GPU-SORT-1", name: "Alpha GPU", slug: "alpha-gpu", price: "100", stock: 10, categoryId: 1 });
    await seedProduct({ sku: "GPU-SORT-2", name: "Beta GPU", slug: "beta-gpu", price: "300", stock: 0, categoryId: 1 });
    await seedProduct({
      sku: "SSD-SORT-1",
      name: "Gamma SSD",
      slug: "gamma-ssd",
      price: "50",
      stock: 5,
      categoryId: 2,
      description: "A fast NVMe SSD drive",
    });
    await seedProduct({ sku: "GPU-SORT-3", name: "Delta GPU", slug: "delta-gpu", price: "200", stock: 7, categoryId: 1 });
  });

  it("returns only active products", async () => {
    await seedProduct({ sku: "GPU-HIDDEN", name: "Hidden GPU", slug: "hidden-gpu", price: "999", stock: 1, categoryId: 1, isActive: false });
    const { items } = await listProducts({ perPage: 48 }, testDb.client);
    expect(items.some((p) => p.slug === "hidden-gpu")).toBe(false);
    expect(items.some((p) => p.slug === "alpha-gpu")).toBe(true);
  });

  it("filters by category slug", async () => {
    const { items, total } = await listProducts({ category: "storage", perPage: 48 }, testDb.client);
    expect(total).toBe(1);
    expect(items[0].slug).toBe("gamma-ssd");
  });

  it("searches name and description", async () => {
    const { total } = await listProducts({ q: "Gamma", perPage: 48 }, testDb.client);
    expect(total).toBe(1);
    const { total: byDescription } = await listProducts({ q: "NVMe", perPage: 48 }, testDb.client);
    expect(byDescription).toBe(1);
  });

  it("filters by price range", async () => {
    const { total } = await listProducts({ minPrice: 150, maxPrice: 250, perPage: 48 }, testDb.client);
    expect(total).toBe(1);
    expect((await listProducts({ minPrice: 150, perPage: 48 }, testDb.client)).total).toBe(2);
  });

  it("filters in-stock only", async () => {
    const { total } = await listProducts({ inStock: true, perPage: 48 }, testDb.client);
    expect((await listProducts({ category: "graphics-cards", inStock: true, perPage: 48 }, testDb.client)).total).toBe(2);
    expect(total).toBeGreaterThan(0);
  });

  it("sorts by price asc/desc and name", async () => {
    const asc = await listProducts({ category: "graphics-cards", sort: "price-asc", perPage: 48 }, testDb.client);
    expect(asc.items[0].price.toString()).toBe("100");
    const desc = await listProducts({ category: "graphics-cards", sort: "price-desc", perPage: 48 }, testDb.client);
    expect(desc.items[0].price.toString()).toBe("300");
    const byName = await listProducts({ category: "graphics-cards", sort: "name", perPage: 48 }, testDb.client);
    expect(byName.items.map((p) => p.name)).toEqual(["Alpha GPU", "Beta GPU", "Delta GPU"]);
  });

  it("paginates correctly", async () => {
    const page1 = await listProducts({ category: "graphics-cards", sort: "price-asc", perPage: 2 }, testDb.client);
    expect(page1.items.length).toBe(2);
    expect(page1.totalPages).toBe(2);
    const page2 = await listProducts({ category: "graphics-cards", sort: "price-asc", perPage: 2, page: 2 }, testDb.client);
    expect(page2.items.length).toBe(1);
    expect(page2.items[0].price.toString()).toBe("300");
  });
});

describe("getProductBySlug / updateProduct / deleteProduct", () => {
  it("returns a product with its category", async () => {
    await seedProduct({ sku: "GPU-DETAIL", name: "Detail GPU", slug: "detail-gpu" });
    const found = await getProductBySlug("detail-gpu", testDb.client);
    expect(found?.category.name).toBe("Graphics Cards");
  });

  it("returns null for an unknown slug", async () => {
    await expect(getProductBySlug("does-not-exist", testDb.client)).resolves.toBeNull();
  });

  it("updates fields", async () => {
    const product = await seedProduct({ sku: "GPU-UPDATE", name: "Update Me" });
    const updated = await updateProduct(
      product.id,
      { name: "Updated", price: "1200", stock: 3, categoryId: 2 },
      testDb.client,
    );
    expect(updated.name).toBe("Updated");
    expect(updated.price.toString()).toBe("1200");
    expect(updated.stock).toBe(3);
    expect(updated.category.slug).toBe("storage");
  });

  it("throws 404 when updating a missing product", async () => {
    await expect(updateProduct(99999, { name: "Nope" }, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("deletes a product that has no cart/order references", async () => {
    const product = await seedProduct({ sku: "GPU-DELETE" });
    await deleteProduct(product.id, testDb.client);
    await expect(getProductBySlug(product.slug, testDb.client)).resolves.toBeNull();
  });

  it("refuses to delete a product that is in a cart (409)", async () => {
    const product = await seedProduct({ sku: "GPU-IN-CART" });
    const user = await testDb.client.user.create({
      data: { email: "cart@example.com", passwordHash: "hash", name: "Cart User", role: "CUSTOMER" },
    });
    const cart = await testDb.client.cart.create({ data: { userId: user.id } });
    await testDb.client.cartItem.create({
      data: { cartId: cart.id, productId: product.id, quantity: 1 },
    });

    await expect(deleteProduct(product.id, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("refuses to delete a product that is in an order (409)", async () => {
    const product = await seedProduct({ sku: "GPU-IN-ORDER", name: "Order GPU", slug: "order-gpu" });
    const user = await testDb.client.user.create({
      data: { email: "order@example.com", passwordHash: "hash", name: "Order User", role: "CUSTOMER" },
    });
    const order = await testDb.client.order.create({
      data: {
        orderNumber: "ORD-DELETE-TEST",
        userId: user.id,
        shipRecipient: "Order User",
        shipLine1: "1 Test St",
        shipCity: "Testville",
        shipPostalCode: "12345",
        shipCountry: "Test",
        subtotal: 1999.99,
        tax: 0,
        shippingCost: 0,
        total: 1999.99,
      },
    });
    await testDb.client.orderItem.create({
      data: { orderId: order.id, productId: product.id, productName: product.name, unitPrice: product.price, quantity: 1 },
    });

    await expect(deleteProduct(product.id, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("refuses to delete a product with inventory history (409) and steers towards deactivation", async () => {
    const product = await seedProduct({ sku: "GPU-IN-EVENTS", name: "Events GPU", slug: "events-gpu" });
    await testDb.client.inventoryEvent.create({
      data: { productId: product.id, delta: -2, reason: "test adjustment" },
    });

    await expect(deleteProduct(product.id, testDb.client)).rejects.toMatchObject({
      statusCode: 409,
      message: expect.stringContaining("Deactivate"),
    });
  });
});

describe("listProductsBySlugs", () => {
  it("returns only active products, in the requested order", async () => {
    await testDb.client.product.createMany({
      data: [
        { name: "Featured A", slug: "feat-a", sku: "FEAT-A-1", price: 10, stock: 5, isActive: true, categoryId: 1 },
        { name: "Hidden B", slug: "feat-b", sku: "FEAT-B-1", price: 20, stock: 5, isActive: false, categoryId: 1 },
        { name: "Featured C", slug: "feat-c", sku: "FEAT-C-1", price: 30, stock: 5, isActive: true, categoryId: 1 },
      ],
    });
    const result = await listProductsBySlugs(["feat-c", "feat-b", "missing-slug", "feat-a"], testDb.client);
    expect(result.map((p) => p.slug)).toEqual(["feat-c", "feat-a"]);
  });

  it("returns an empty list when no slugs match", async () => {
    const result = await listProductsBySlugs(["nope", "also-nope"], testDb.client);
    expect(result).toEqual([]);
  });

  it("returns an empty list for an empty slug array", async () => {
    await expect(listProductsBySlugs([], testDb.client)).resolves.toEqual([]);
  });
});
