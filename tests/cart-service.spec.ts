// Integration tests for the cart service against a throw-away SQLite database
// (real migrations applied, see tests/helpers/test-db.ts).
//
// Each test that mutates the cart uses a fresh user + product ("cart context")
// so runs are fully isolated and order-independent.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import { getCart, addToCart, updateCartItem, removeCartItem, clearCart, getCartItemCount, emptyCart } from "@/lib/services/cart";

let testDb: TestDatabase;
let productId: number;

// `prisma migrate deploy` cold-starts the Prisma CLI, so allow more time.
beforeAll(async () => {
  testDb = createTestDatabase();

  const category = await testDb.client.category.create({
    data: { name: "Keyboards", slug: "keyboards" },
  });

  const product = await testDb.client.product.create({
    data: {
      name: "MX Switch Board",
      slug: "mx-switch-board",
      sku: "KBD-001",
      price: 99.5,
      stock: 10,
      categoryId: category.id,
    },
  });
  productId = product.id;
}, 120_000);

afterAll(() => {
  testDb.cleanup();
});

// Fresh user + product so every mutation test starts from a clean state.
async function cartContext() {
  const user = await testDb.client.user.create({
    data: { name: "Cart User", email: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`, passwordHash: await hashPassword("Secret123") },
  });
  const category = await testDb.client.category.findFirstOrThrow();
  const product = await testDb.client.product.create({
    data: {
      name: "Context Product",
      slug: `ctx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      sku: `CTX-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      price: 99.5,
      stock: 10,
      categoryId: category.id,
    },
  });
  return { user: user.id, product: product.id };
}

describe("getCart", () => {
  it("returns an empty cart for a user with no cart row yet", async () => {
    const fresh = await testDb.client.user.create({
      data: { name: "No Cart", email: `nocart-${Date.now()}@example.com`, passwordHash: await hashPassword("Secret123") },
    });
    const cart = await getCart(fresh.id, testDb.client);
    expect(cart).toEqual(emptyCart);
  });

  it("computes item count, line count and subtotal as exact Decimal strings", async () => {
    const { user, product } = await cartContext();
    await addToCart(user, { productId: product, quantity: 2 }, testDb.client);
    const cart = await getCart(user, testDb.client);

    expect(cart.lineCount).toBe(1);
    expect(cart.itemCount).toBe(2);
    // 99.5 × 2 = 199, serialized as a plain Decimal string (display formatting
    // is applied in the UI layer via formatPrice).
    expect(cart.subtotal).toBe("199");
    expect(cart.items[0].lineTotal).toBe("199");
  });
});

describe("addToCart", () => {
  it("adds a new line to the user's cart", async () => {
    const { user, product } = await cartContext();
    const cart = await addToCart(user, { productId: product, quantity: 1 }, testDb.client);
    expect(cart.lineCount).toBe(1);
    expect(cart.items[0].quantity).toBe(1);
  });

  it("increments the quantity when the same product is added again", async () => {
    const { user, product } = await cartContext();
    await addToCart(user, { productId: product, quantity: 2 }, testDb.client);
    const cart = await addToCart(user, { productId: product, quantity: 3 }, testDb.client);
    const line = cart.items.find((item) => item.productId === product);
    expect(line?.quantity).toBe(5);
  });

  it("creates the cart row on first add (one cart per user)", async () => {
    const { user, product } = await cartContext();
    await addToCart(user, { productId: product, quantity: 1 }, testDb.client);

    const carts = await testDb.client.cart.findMany({ where: { userId: user } });
    expect(carts).toHaveLength(1);
  });

  it("defaults quantity to 1 when omitted", async () => {
    const { user, product } = await cartContext();
    const cart = await addToCart(user, { productId: product }, testDb.client);
    const line = cart.items.find((item) => item.productId === product);
    expect(line?.quantity).toBe(1);
  });

  it("rejects a nonexistent product with a 404 error", async () => {
    const { user } = await cartContext();
    await expect(addToCart(user, { productId: 999_999, quantity: 1 }, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });

  it("rejects adding an inactive product with a 400 error", async () => {
    const { user } = await cartContext();
    const category = await testDb.client.category.findFirstOrThrow();
    const inactive = await testDb.client.product.create({
      data: { name: "Retired", slug: `retired-${Date.now()}`, sku: `RET-${Date.now()}`, price: 10, stock: 5, isActive: false, categoryId: category.id },
    });
    await expect(addToCart(user, { productId: inactive.id, quantity: 1 }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects quantities that exceed stock with a 409 error", async () => {
    const { user, product } = await cartContext(); // stock 10
    await expect(addToCart(user, { productId: product, quantity: 50 }, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("rejects invalid payloads with a 400 error", async () => {
    const { user, product } = await cartContext();
    await expect(addToCart(user, { quantity: 0 }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    await expect(addToCart(user, { productId: product, quantity: 1.5 }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    await expect(addToCart(user, { productId: product, quantity: -1 }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
    // A line cannot exceed 99 units regardless of stock.
    await expect(addToCart(user, { productId: product, quantity: 999 }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });

  it("rejects a forged role/userId in the payload (strict schema)", async () => {
    const { user, product } = await cartContext();
    await expect(addToCart(user, { productId: product, quantity: 1, role: "ADMIN", userId: 1 }, testDb.client)).rejects.toMatchObject({ statusCode: 400 });
  });
});

describe("updateCartItem", () => {
  it("updates the quantity of an existing line", async () => {
    const { user, product } = await cartContext();
    await addToCart(user, { productId: product, quantity: 1 }, testDb.client);
    const cart = await updateCartItem(user, product, { quantity: 4 }, testDb.client);
    const line = cart.items.find((item) => item.productId === product);
    expect(line?.quantity).toBe(4);
  });

  it("rejects a quantity above stock with a 409 error", async () => {
    const { user, product } = await cartContext(); // stock 10
    await addToCart(user, { productId: product, quantity: 1 }, testDb.client);
    await expect(updateCartItem(user, product, { quantity: 99 }, testDb.client)).rejects.toMatchObject({ statusCode: 409 });
  });

  it("returns a 404 for a product not in the user's cart", async () => {
    const { user } = await cartContext();
    await expect(updateCartItem(user, 424_242, { quantity: 2 }, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("removeCartItem", () => {
  it("removes a line from the cart", async () => {
    const { user, product } = await cartContext();
    await addToCart(user, { productId: product, quantity: 2 }, testDb.client);
    const cart = await removeCartItem(user, product, testDb.client);
    expect(cart.items.find((item) => item.productId === product)).toBeUndefined();
    expect(cart.lineCount).toBe(0);
  });

  it("returns a 404 for a product not in the user's cart", async () => {
    const { user } = await cartContext();
    await expect(removeCartItem(user, productId, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("clearCart", () => {
  it("empties the cart without deleting the cart row", async () => {
    const { user, product } = await cartContext();
    await addToCart(user, { productId: product, quantity: 2 }, testDb.client);
    const cart = await clearCart(user, testDb.client);
    expect(cart).toEqual(emptyCart);

    const carts = await testDb.client.cart.findMany({ where: { userId: user } });
    expect(carts).toHaveLength(1);
  });
});

describe("getCartItemCount", () => {
  it("returns the total units across all lines, not the line count", async () => {
    const { user, product } = await cartContext();
    const category = await testDb.client.category.findFirstOrThrow();
    const productB = await testDb.client.product.create({
      data: { name: "Keycaps", slug: `keycaps-${Date.now()}`, sku: `KC-${Date.now()}`, price: 30, stock: 50, categoryId: category.id },
    });

    expect(await getCartItemCount(user, testDb.client)).toBe(0);

    await addToCart(user, { productId: product, quantity: 2 }, testDb.client);
    await addToCart(user, { productId: productB.id, quantity: 3 }, testDb.client);
    expect(await getCartItemCount(user, testDb.client)).toBe(5);
  });
});
