// Integration tests for the inventory service (Phase 8) against a throw-away
// SQLite database (real migrations applied, see tests/helpers/test-db.ts).
//
// These verify the admin-only stock adjustment guarantees:
//   - adjustments never push stock below zero (or above the ceiling) even when
//     two adjustments race,
//   - every adjustment writes an InventoryEvent audit record (delta, reason,
//     admin id) in the same transaction — a failed adjustment leaves no event
//     and no stock change,
//   - product-edit stock changes are audited too when made by an admin,
//   - the audit history is per-product, newest first, and the storefront
//     low-stock rule (lib/storefront.ts) drives listLowStockProducts.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { adjustStock, listInventoryHistory, listLowStockProducts, PRODUCT_EDIT_REASON } from "@/lib/services/inventory";
import { updateProduct } from "@/lib/services/products";
import { addToCart } from "@/lib/services/cart";
import { createOrder } from "@/lib/services/checkout";
import { inventoryAdjustSchema } from "@/lib/validation/inventory";
import { LOW_STOCK_THRESHOLD } from "@/lib/storefront";

let testDb: TestDatabase;

beforeAll(() => {
  testDb = createTestDatabase();
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

async function seedContext() {
  const admin = await testDb.client.user.create({
    data: { name: "Admin", email: `admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@miyabi.dev`, passwordHash: await hashPassword("Secret123"), role: "ADMIN" },
  });
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
  });
  const product = await testDb.client.product.create({
    data: { name: "Inventory GPU", slug: `inv-gpu-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, sku: `INV-${Date.now()}`, price: 500, stock: 10, categoryId: category.id },
  });
  return { adminId: admin.id, categoryId: category.id, productId: product.id };
}

function eventCount(productId: number) {
  return testDb.client.inventoryEvent.count({ where: { productId } });
}

describe("inventoryAdjustSchema", () => {
  it("accepts a positive adjustment with a reason", () => {
    expect(inventoryAdjustSchema.safeParse({ delta: 5, reason: "Restock shipment INB-2041" }).success).toBe(true);
  });

  it("accepts a negative adjustment with a reason", () => {
    expect(inventoryAdjustSchema.safeParse({ delta: -3, reason: "Damaged units removed" }).success).toBe(true);
  });

  it("rejects a zero delta", () => {
    expect(inventoryAdjustSchema.safeParse({ delta: 0, reason: "No-op" }).success).toBe(false);
  });

  it("rejects a non-integer delta", () => {
    expect(inventoryAdjustSchema.safeParse({ delta: 2.5, reason: "Restock" }).success).toBe(false);
  });

  it("rejects a missing or too-short reason", () => {
    expect(inventoryAdjustSchema.safeParse({ delta: 1 }).success).toBe(false);
    expect(inventoryAdjustSchema.safeParse({ delta: 1, reason: "  " }).success).toBe(false);
    expect(inventoryAdjustSchema.safeParse({ delta: 1, reason: "ab" }).success).toBe(false);
  });

  it("rejects forged identity/money fields with a strict schema", () => {
    const forged = { delta: 1, reason: "Restock", productId: 7, adminId: 3, userId: 2, role: "ADMIN", stock: "999" };
    expect(inventoryAdjustSchema.safeParse(forged).success).toBe(false);
  });
});

describe("adjustStock", () => {
  it("increments stock and writes an audit event with the admin id", async () => {
    const { adminId, productId } = await seedContext();
    const result = await adjustStock(adminId, productId, { delta: 5, reason: "Restock shipment INB-2041" }, testDb.client);

    expect(result.product.stock).toBe(15);
    expect(result.event.delta).toBe(5);
    expect(result.event.reason).toBe("Restock shipment INB-2041");
    expect(result.event.admin?.id).toBe(adminId);

    const stored = await testDb.client.inventoryEvent.findUnique({ where: { id: result.event.id } });
    expect(stored?.delta).toBe(5);
    expect(stored?.adminId).toBe(adminId);
    expect((await testDb.client.product.findUnique({ where: { id: productId } }))?.stock).toBe(15);
  });

  it("decrements stock and writes a negative audit event", async () => {
    const { adminId, productId } = await seedContext();
    const result = await adjustStock(adminId, productId, { delta: -3, reason: "Damaged units removed" }, testDb.client);

    expect(result.product.stock).toBe(7);
    expect(result.event.delta).toBe(-3);
    expect((await testDb.client.product.findUnique({ where: { id: productId } }))?.stock).toBe(7);
  });

  it("allows adjusting stock exactly to zero", async () => {
    const { adminId, productId } = await seedContext();
    const result = await adjustStock(adminId, productId, { delta: -10, reason: "Write-off" }, testDb.client);
    expect(result.product.stock).toBe(0);
  });

  it("rejects a decrement that would go below zero and rolls back (409, no event)", async () => {
    const { adminId, productId } = await seedContext();
    const before = await eventCount(productId);

    await expect(adjustStock(adminId, productId, { delta: -11, reason: "Over-removal" }, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
    expect((await testDb.client.product.findUnique({ where: { id: productId } }))?.stock).toBe(10);
    expect(await eventCount(productId)).toBe(before);
  });

  it("rejects an adjustment for a nonexistent product with 404", async () => {
    const { adminId } = await seedContext();
    await expect(adjustStock(adminId, 999_999, { delta: 1, reason: "Restock" }, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects an invalid payload with 400", async () => {
    const { adminId, productId } = await seedContext();
    await expect(adjustStock(adminId, productId, { delta: 0, reason: "No-op" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    await expect(adjustStock(adminId, productId, { delta: 1, role: "ADMIN" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("handles concurrent decrements without ever going negative", async () => {
    const { adminId, productId } = await seedContext(); // stock 10
    const results = await Promise.allSettled([
      adjustStock(adminId, productId, { delta: -7, reason: "Sale #1" }, testDb.client),
      adjustStock(adminId, productId, { delta: -7, reason: "Sale #2" }, testDb.client),
    ]);

    // Exactly one adjustment can win: the guarded update (`WHERE stock >= 7`)
    // means the second can never bring stock below zero — either it fails the
    // guard (409) or the DB rejects the concurrent write; the stock bounds and
    // the audit trail are what matter.
    const settled = results.map((r) => r.status);
    expect(settled.filter((s) => s === "fulfilled")).toHaveLength(1);
    expect(settled.filter((s) => s === "rejected")).toHaveLength(1);

    // Only one decrement applied, never 10 - 14, and only one audit event.
    const stock = (await testDb.client.product.findUnique({ where: { id: productId } }))?.stock;
    expect(stock).toBe(3);
    expect(await eventCount(productId)).toBe(1);
  });

  it("records checkout orders in the same audit history (reuses the checkout transaction)", async () => {
    const { productId } = await seedContext();
    const customer = await testDb.client.user.create({
      data: { name: "Buyer", email: `buyer-${Date.now()}@example.com`, passwordHash: await hashPassword("Secret123") },
    });
    await addToCart(customer.id, { productId, quantity: 2 }, testDb.client);
    const order = await createOrder(customer.id, {
      recipient: "Ada Lovelace",
      line1: "1 Analytical Engine Way",
      city: "London",
      postalCode: "SW1A 1AA",
      country: "United Kingdom",
    }, testDb.client);

    const history = await listInventoryHistory(productId, testDb.client);
    const orderEvent = history.events.find((event) => event.reason === `order ${order.orderNumber}`);
    expect(orderEvent?.delta).toBe(-2);
    expect(orderEvent?.admin).toBeNull();
    expect(history.product.stock).toBe(8);
  });
});

describe("product-edit stock audit", () => {
  it("records a product-edit event when an admin changes stock via updateProduct", async () => {
    const { adminId, productId } = await seedContext();
    const updated = await updateProduct(productId, { stock: 3, name: "Inventory GPU" }, testDb.client, adminId);

    expect(updated.stock).toBe(3);
    const event = await testDb.client.inventoryEvent.findFirst({ where: { productId } });
    expect(event?.delta).toBe(-7); // 10 -> 3
    expect(event?.reason).toBe(PRODUCT_EDIT_REASON(3));
    expect(event?.adminId).toBe(adminId);
  });

  it("records a positive delta for a stock increase via product edit", async () => {
    const { adminId, productId } = await seedContext();
    await updateProduct(productId, { stock: 25 }, testDb.client, adminId);
    const event = await testDb.client.inventoryEvent.findFirst({ where: { productId } });
    expect(event?.delta).toBe(15);
    expect(event?.reason).toBe(PRODUCT_EDIT_REASON(25));
  });

  it("does not record an event when stock is unchanged", async () => {
    const { adminId, productId } = await seedContext();
    await updateProduct(productId, { stock: 10, name: "Renamed" }, testDb.client, adminId);
    expect(await eventCount(productId)).toBe(0);
  });

  it("does not record an event when called without an admin id (backwards compatible)", async () => {
    const { productId } = await seedContext();
    await updateProduct(productId, { stock: 4 }, testDb.client);
    expect(await eventCount(productId)).toBe(0);
  });
});

describe("listLowStockProducts", () => {
  it("returns products at or below the threshold, ascending by stock, including out of stock", async () => {
    const { categoryId } = await seedContext();
    const names: Record<number, string> = {};
    for (const [i, stock] of [0, 3, LOW_STOCK_THRESHOLD, LOW_STOCK_THRESHOLD + 1, 40].entries()) {
      const product = await testDb.client.product.create({
        data: { name: `LS ${i}`, slug: `ls-${Date.now()}-${i}`, sku: `LS-${Date.now()}-${i}`, price: 10, stock, categoryId },
      });
      names[product.id] = `LS ${i}`;
    }

    const low = await listLowStockProducts(testDb.client);
    const ours = low.filter((product) => names[product.id] !== undefined);
    expect(ours.map((product) => product.stock)).toEqual([0, 3, LOW_STOCK_THRESHOLD]);
    expect(ours.map((product) => product.stock)).toEqual([0, 3, 5]);
  });
});

describe("listInventoryHistory", () => {
  it("returns events newest first with admin info", async () => {
    const { adminId, productId } = await seedContext();
    await adjustStock(adminId, productId, { delta: 5, reason: "First" }, testDb.client);
    await adjustStock(adminId, productId, { delta: 2, reason: "Second" }, testDb.client);

    const history = await listInventoryHistory(productId, testDb.client);
    expect(history.events).toHaveLength(2);
    expect(history.events[0].reason).toBe("Second");
    expect(history.events[1].reason).toBe("First");
    expect(history.events[0].delta).toBe(2);
    expect(history.events[0].admin?.email).toMatch(/@miyabi\.dev$/);
    expect(history.product.stock).toBe(17);
  });

  it("returns an empty history for a product with no changes", async () => {
    const { productId } = await seedContext();
    const history = await listInventoryHistory(productId, testDb.client);
    expect(history.events).toHaveLength(0);
    expect(history.product.stock).toBe(10);
  });

  it("throws 404 for a nonexistent product", async () => {
    await expect(listInventoryHistory(999_999, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });
});
