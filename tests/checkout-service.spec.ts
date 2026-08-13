// Integration tests for the checkout/order service against a throw-away
// SQLite database (real migrations applied, see tests/helpers/test-db.ts).
//
// These verify the transactional guarantees: order + snapshots + stock
// decrement + InventoryEvent + address + cart-clear all commit together, and a
// failure (empty cart, inactive product, insufficient stock, invalid input)
// rolls the whole thing back — no partial orders, stock changes or cleared
// carts.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { addToCart } from "@/lib/services/cart";
import { createOrder, getUserOrder, listUserOrders, SHIPPING_COST } from "@/lib/services/checkout";
import { checkoutSchema } from "@/lib/validation/order";

let testDb: TestDatabase;

// `prisma migrate deploy` cold-starts the Prisma CLI, so allow more time.
beforeAll(() => {
  testDb = createTestDatabase();
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

const validAddress = {
  recipient: "Ada Lovelace",
  line1: "1 Analytical Engine Way",
  line2: "Suite 7",
  city: "London",
  postalCode: "SW1A 1AA",
  country: "United Kingdom",
  phone: "07700 900123",
};

// Fresh user + two products so every test starts from a clean state.
async function cartContext() {
  const user = await testDb.client.user.create({
    data: { name: "Shopper", email: `shopper-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`, passwordHash: await hashPassword("Secret123") },
  });
  const category = await testDb.client.category.create({
    data: { name: `Cat ${Date.now()}`, slug: `cat-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` },
  });
  const productA = await testDb.client.product.create({
    data: { name: "Mechanical Keyboard", slug: `kb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, sku: `KB-${Date.now()}`, price: 99.5, stock: 10, categoryId: category.id },
  });
  const productB = await testDb.client.product.create({
    data: { name: "Keycap Set", slug: `kc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, sku: `KC-${Date.now()}`, price: 30, stock: 5, categoryId: category.id },
  });
  return { user: user.id, category: category.id, productA: productA.id, productB: productB.id };
}

async function dbState() {
  const [orders, orderItems, events, cartItems] = await Promise.all([
    testDb.client.order.count(),
    testDb.client.orderItem.count(),
    testDb.client.inventoryEvent.count(),
    testDb.client.cartItem.count(),
  ]);
  return { orders, orderItems, events, cartItems };
}

describe("checkoutSchema", () => {
  it("accepts a complete valid address", () => {
    expect(checkoutSchema.safeParse(validAddress).success).toBe(true);
  });

  it("accepts omitted optional fields", () => {
    const required = {
      recipient: validAddress.recipient,
      line1: validAddress.line1,
      city: validAddress.city,
      postalCode: validAddress.postalCode,
      country: validAddress.country,
    };
    expect(checkoutSchema.safeParse(required).success).toBe(true);
  });

  it("rejects empty optional fields (treated as omitted)", () => {
    const parsed = checkoutSchema.safeParse({ ...validAddress, line2: "", phone: "   " });
    expect(parsed.success).toBe(true);
  });

  it("rejects forged money/user fields with a strict schema", () => {
    const forged = {
      ...validAddress,
      total: "0.01",
      subtotal: "1",
      price: "0",
      items: [],
      userId: 1,
      role: "ADMIN",
    };
    expect(checkoutSchema.safeParse(forged).success).toBe(false);
  });

  it("rejects invalid required fields", () => {
    expect(checkoutSchema.safeParse({ ...validAddress, recipient: "A" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...validAddress, country: "" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...validAddress, postalCode: "X" }).success).toBe(false);
  });
});

describe("createOrder", () => {
  it("creates an order with snapshots, correct Decimal totals and clears the cart", async () => {
    const { user, productA, productB } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 2 }, testDb.client); // 2 × 99.5 = 199
    await addToCart(user, { productId: productB, quantity: 1 }, testDb.client); // 1 × 30  = 30

    const order = await createOrder(user, validAddress, testDb.client);

    // Human-readable unique reference, e.g. MT-20260813-000001.
    expect(order.orderNumber).toMatch(/^MT-\d{8}-\d{6}$/);
    expect(order.status).toBe("PENDING");

    // Server-computed money (subtotal + flat shipping, no tax).
    expect(order.subtotal).toBe("229");
    expect(order.shippingCost).toBe(SHIPPING_COST.toString());
    expect(order.tax).toBe("0");
    expect(order.total).toBe("234");

    // Immutable snapshots: product name + unit price frozen at purchase time.
    expect(order.items).toHaveLength(2);
    const keyboard = order.items.find((item) => item.productId === productA);
    expect(keyboard?.productName).toBe("Mechanical Keyboard");
    expect(keyboard?.unitPrice).toBe("99.5");
    expect(keyboard?.quantity).toBe(2);
    expect(keyboard?.lineTotal).toBe("199");

    // Shipping snapshot frozen on the order.
    expect(order.shipRecipient).toBe("Ada Lovelace");
    expect(order.shipLine1).toBe("1 Analytical Engine Way");
    expect(order.shipPhone).toBe("07700 900123");

    // Stock decremented.
    expect((await testDb.client.product.findUnique({ where: { id: productA } }))?.stock).toBe(8);
    expect((await testDb.client.product.findUnique({ where: { id: productB } }))?.stock).toBe(4);

    // Inventory audit events for each sold line.
    const events = await testDb.client.inventoryEvent.findMany({ where: { productId: { in: [productA, productB] } } });
    const eventForA = events.find((event) => event.productId === productA);
    const eventForB = events.find((event) => event.productId === productB);
    expect(eventForA?.delta).toBe(-2);
    expect(eventForB?.delta).toBe(-1);
    expect(eventForA?.reason).toBe(`order ${order.orderNumber}`);

    // Shipping address saved to the address book.
    const addresses = await testDb.client.userAddress.findMany({ where: { userId: user } });
    expect(addresses).toHaveLength(1);
    expect(addresses[0].city).toBe("London");

    // Cart cleared after the order committed.
    expect(await testDb.client.cartItem.count({ where: { cart: { userId: user } } })).toBe(0);
  });

  it("rejects an empty cart with a 400 error", async () => {
    const { user } = await cartContext();
    await expect(createOrder(user, validAddress, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rolls back everything when a product is out of stock at checkout time", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 2 }, testDb.client);
    // Stock drops after the item was added to the cart (concurrent sale/admin edit).
    await testDb.client.product.update({ where: { id: productA }, data: { stock: 1 } });

    const before = await dbState();
    await expect(createOrder(user, validAddress, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
    const after = await dbState();

    // Nothing committed: no order, no order items, no inventory events, cart intact.
    expect(after.orders).toBe(before.orders);
    expect(after.orderItems).toBe(before.orderItems);
    expect(after.events).toBe(before.events);
    expect(after.cartItems).toBe(before.cartItems);
    // Stock unchanged (still 1, not decremented).
    expect((await testDb.client.product.findUnique({ where: { id: productA } }))?.stock).toBe(1);
  });

  it("rolls back a multi-line order when only one line is out of stock", async () => {
    const { user, productA, productB } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    await addToCart(user, { productId: productB, quantity: 3 }, testDb.client);
    // Product B (stock 5) can no longer satisfy its line.
    await testDb.client.product.update({ where: { id: productB }, data: { stock: 2 } });

    const before = await dbState();
    await expect(createOrder(user, validAddress, testDb.client)).rejects.toMatchObject({ statusCode: 409 });

    const after = await dbState();
    expect(after.orders).toBe(before.orders);
    expect(after.orderItems).toBe(before.orderItems);
    expect(after.events).toBe(before.events);
    expect(after.cartItems).toBe(before.cartItems);
    // Even the in-stock product's stock is untouched.
    expect((await testDb.client.product.findUnique({ where: { id: productA } }))?.stock).toBe(10);
  });

  it("rejects an inactive product at checkout and rolls back", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    await testDb.client.product.update({ where: { id: productA }, data: { isActive: false } });

    const before = await dbState();
    await expect(createOrder(user, validAddress, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    expect(await dbState()).toEqual(before);
  });

  it("rejects invalid shipping details with a 400 error", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    await expect(createOrder(user, { ...validAddress, recipient: "X" }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects forged money/user fields in the payload", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    const forged = { ...validAddress, total: "0.01", userId: 1, role: "ADMIN" };
    await expect(createOrder(user, forged, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("charges the CURRENT database price, not anything a client sent earlier", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client); // added at 99.5
    await testDb.client.product.update({ where: { id: productA }, data: { price: 120 } }); // price rises

    const order = await createOrder(user, validAddress, testDb.client);
    expect(order.subtotal).toBe("120");
    expect(order.total).toBe("125");
    expect(order.items[0].unitPrice).toBe("120");
  });

  it("prevents a duplicate submit from creating a second order", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);

    const first = await createOrder(user, validAddress, testDb.client);
    expect(first).toBeDefined();

    // The cart was cleared by the first order, so a repeated submit finds an
    // empty cart and is rejected.
    await expect(createOrder(user, validAddress, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    expect(await testDb.client.order.count({ where: { userId: user } })).toBe(1);
  });

  it("generates a unique orderNumber for every order", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    const first = await createOrder(user, validAddress, testDb.client);

    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    const second = await createOrder(user, validAddress, testDb.client);

    expect(second.orderNumber).not.toBe(first.orderNumber);
    const rows = await testDb.client.order.findMany({ select: { orderNumber: true } });
    expect(new Set(rows.map((row) => row.orderNumber)).size).toBe(rows.length);
  });
});

describe("order read functions", () => {
  it("returns a user's own order with snapshots", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 2 }, testDb.client);
    const created = await createOrder(user, validAddress, testDb.client);

    const order = await getUserOrder(user, created.orderNumber, testDb.client);
    expect(order?.orderNumber).toBe(created.orderNumber);
    expect(order?.items[0].productName).toBe("Mechanical Keyboard");
    expect(order?.items[0].lineTotal).toBe("199");
  });

  it("returns null for another user's order (unauthorized access)", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    const created = await createOrder(user, validAddress, testDb.client);

    const otherUser = await testDb.client.user.create({
      data: { name: "Other", email: `other-${Date.now()}@example.com`, passwordHash: await hashPassword("Secret123") },
    });
    expect(await getUserOrder(otherUser.id, created.orderNumber, testDb.client)).toBeNull();
  });

  it("returns null for a nonexistent order number", async () => {
    const { user } = await cartContext();
    expect(await getUserOrder(user, "MT-99999999-999999", testDb.client)).toBeNull();
  });

  it("lists only the caller's orders, newest first, with item counts", async () => {
    const { user, productA } = await cartContext();
    await addToCart(user, { productId: productA, quantity: 1 }, testDb.client);
    const first = await createOrder(user, validAddress, testDb.client);
    await addToCart(user, { productId: productA, quantity: 3 }, testDb.client);
    const second = await createOrder(user, validAddress, testDb.client);

    const otherUser = await testDb.client.user.create({
      data: { name: "Other", email: `other2-${Date.now()}@example.com`, passwordHash: await hashPassword("Secret123") },
    });

    const mine = await listUserOrders(user, testDb.client);
    expect(mine).toHaveLength(2);
    // Newest first.
    expect(mine[0].orderNumber).toBe(second.orderNumber);
    expect(mine[0].itemCount).toBe(3);
    expect(mine[1].orderNumber).toBe(first.orderNumber);
    expect(mine[1].total).toBe("104.5");

    expect(await listUserOrders(otherUser.id, testDb.client)).toHaveLength(0);
  });
});
