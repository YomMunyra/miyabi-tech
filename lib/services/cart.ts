// Cart service layer.
//
// Business logic for the cart: get, add, update quantity, remove, clear — all
// bound to the authenticated user id (resolved from the session by the route
// handler, never taken from client input). Route handlers and pages stay thin
// and delegate here, which keeps the logic directly testable against a
// throw-away SQLite database (see tests/cart-service.spec.ts).
//
// Guarantees (docs/PROJECT_ARCHITECTURE.md §8/§12):
// - One cart per user (Cart.userId is unique). Duplicate lines are prevented
//   by the unique (cartId, productId) constraint — adding an existing product
//   increments its quantity.
// - Totals are always computed on read (unit price × quantity, summed as
//   Decimal) — never persisted, so price changes in the catalog reflect
//   immediately in the cart.
// - Products must exist and be active; the requested quantity must not exceed
//   stock. Every mutation re-validates these server-side.

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import type { PrismaClient } from "@/app/generated/prisma/client";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { cartAddSchema, cartUpdateSchema, MAX_CART_QUANTITY } from "@/lib/validation/cart";

const lineSelect = {
  quantity: true,
  product: {
    select: {
      id: true,
      name: true,
      slug: true,
      price: true,
      stock: true,
      isActive: true,
      category: { select: { name: true, slug: true } },
      images: { where: { isPrimary: true }, take: 1 },
    },
  },
} satisfies Prisma.CartItemSelect;

export type CartLine = {
  productId: number;
  product: {
    id: number;
    name: string;
    slug: string;
    price: string;
    stock: number;
    isActive: boolean;
    category: { name: string; slug: string };
    imageUrl: string | null;
  };
  quantity: number;
  unitPrice: string;
  lineTotal: string;
};

export type CartResult = {
  items: CartLine[];
  subtotal: string;
  itemCount: number;
  lineCount: number;
};

type CartRow = {
  items: { quantity: number; product: { id: number; name: string; slug: string; price: Prisma.Decimal; stock: number; isActive: boolean; category: { name: string; slug: string }; images: { url: string; alt: string | null }[] } }[];
};

function toCartResult(cart: CartRow | null): CartResult {
  const items: CartLine[] = (cart?.items ?? []).map((line) => {
    const unitPrice = line.product.price;
    const lineTotal = unitPrice.mul(line.quantity);
    return {
      productId: line.product.id,
      product: {
        id: line.product.id,
        name: line.product.name,
        slug: line.product.slug,
        price: unitPrice.toString(),
        stock: line.product.stock,
        isActive: line.product.isActive,
        category: line.product.category,
        imageUrl: line.product.images[0]?.url ?? null,
      },
      quantity: line.quantity,
      unitPrice: unitPrice.toString(),
      lineTotal: lineTotal.toString(),
    };
  });

  const subtotal = items.reduce(
    (sum, line) => sum.plus(new Prisma.Decimal(line.lineTotal)),
    new Prisma.Decimal(0),
  );

  return {
    items,
    subtotal: subtotal.toString(),
    itemCount: items.reduce((sum, line) => sum + line.quantity, 0),
    lineCount: items.length,
  };
}

export const emptyCart: CartResult = { items: [], subtotal: "0", itemCount: 0, lineCount: 0 };

// Reads the current user's cart with computed totals. Returns an empty cart
// when the user has no cart yet (or it is empty) — never throws.
export async function getCart(userId: number, db: PrismaClient = prisma): Promise<CartResult> {
  const cart = await db.cart.findUnique({
    where: { userId },
    include: { items: { select: lineSelect, orderBy: { id: "asc" } } },
  });
  return toCartResult(cart);
}

// Creates a cart for the user if they don't have one. Races are handled by
// falling back to the existing row when the unique constraint fires.
async function getOrCreateCart(userId: number, db: PrismaClient): Promise<{ id: number }> {
  try {
    return await db.cart.create({ data: { userId }, select: { id: true } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return db.cart.findUniqueOrThrow({ where: { userId }, select: { id: true } });
    }
    throw error;
  }
}

// Server-side stock/availability check shared by add + update.
async function assertCanHoldQuantity(product: { id: number; name: string; stock: number; isActive: boolean }, quantity: number) {
  if (!product.isActive) {
    throw new AppError("This product is not available.", 400);
  }
  if (quantity > product.stock) {
    throw new AppError(`Only ${product.stock} unit${product.stock === 1 ? "" : "s"} of "${product.name}" in stock.`, 409);
  }
}

// Adds a product to the cart (or increments the existing line's quantity).
// Validates product existence, availability and stock server-side.
export async function addToCart(userId: number, input: unknown, db: PrismaClient = prisma): Promise<CartResult> {
  const parsed = cartAddSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid cart details.", 400);
  }
  const { productId, quantity } = parsed.data;

  const product = await db.product.findUnique({ where: { id: productId } });
  if (!product) throw new NotFoundError("Product not found.");
  await assertCanHoldQuantity(product, quantity);

  const cart = await getOrCreateCart(userId, db);
  const existing = await db.cartItem.findUnique({
    where: { cartId_productId: { cartId: cart.id, productId } },
  });

  const newQuantity = (existing?.quantity ?? 0) + quantity;
  if (newQuantity > MAX_CART_QUANTITY) {
    throw new AppError(`A line cannot exceed ${MAX_CART_QUANTITY} units.`, 400);
  }
  await assertCanHoldQuantity(product, newQuantity);

  await handleDbError(() =>
    db.cartItem.upsert({
      where: { cartId_productId: { cartId: cart.id, productId } },
      create: { cartId: cart.id, productId, quantity: newQuantity },
      update: { quantity: newQuantity },
    }),
  );

  return getCart(userId, db);
}

// Updates the quantity of an existing line in the user's cart.
export async function updateCartItem(userId: number, productId: number, input: unknown, db: PrismaClient = prisma): Promise<CartResult> {
  const parsed = cartUpdateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid cart details.", 400);
  }

  const line = await db.cartItem.findFirst({
    where: { productId, cart: { userId } },
    include: { product: { select: { id: true, name: true, stock: true, isActive: true } } },
  });
  if (!line) throw new NotFoundError("Item not found in your cart.");

  await assertCanHoldQuantity(line.product, parsed.data.quantity);

  await handleDbError(() =>
    db.cartItem.update({
      where: { id: line.id },
      data: { quantity: parsed.data.quantity },
    }),
  );

  return getCart(userId, db);
}

// Removes a single line from the user's cart.
export async function removeCartItem(userId: number, productId: number, db: PrismaClient = prisma): Promise<CartResult> {
  const line = await db.cartItem.findFirst({
    where: { productId, cart: { userId } },
    select: { id: true },
  });
  if (!line) throw new NotFoundError("Item not found in your cart.");

  await handleDbError(() => db.cartItem.delete({ where: { id: line.id } }));
  return getCart(userId, db);
}

// Removes every line from the user's cart (used by checkout in Phase 7).
export async function clearCart(userId: number, db: PrismaClient = prisma): Promise<CartResult> {
  await handleDbError(() => db.cartItem.deleteMany({ where: { cart: { userId } } }));
  return getCart(userId, db);
}

// Total units in the user's cart — used for the header badge.
export async function getCartItemCount(userId: number, db: PrismaClient = prisma): Promise<number> {
  const cart = await db.cart.findUnique({
    where: { userId },
    select: { items: { select: { quantity: true } } },
  });
  return cart ? cart.items.reduce((sum, item) => sum + item.quantity, 0) : 0;
}
