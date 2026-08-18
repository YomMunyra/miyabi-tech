// Checkout and order service.
//
// createOrder is the transactional orchestration point of the store
// (docs/PROJECT_ARCHITECTURE.md §8/§12):
//
//   1. Validates the shipping address (Zod, strict — forged money/user fields
//      are rejected).
//   2. Loads the user's cart and rejects an empty cart.
//   3. Re-validates every line against CURRENT product data (existence,
//      `isActive`, stock) — the client's cart totals are never trusted.
//   4. Computes subtotal/shipping/total from the database prices as
//      `Prisma.Decimal` (never floats).
//   5. Runs everything in ONE Prisma transaction:
//        - re-checks each product and atomically decrements stock with a
//          guarded update (`WHERE stock >= qty`) so concurrent checkouts
//          cannot oversell,
//        - creates the Order with immutable shipping + totals snapshots,
//        - creates OrderItem rows with the productName/unitPrice snapshot,
//        - records an InventoryEvent per product sold (audit trail),
//        - saves the shipping address to the user's address book,
//        - clears the cart — only after the order is created.
//      Any failure (e.g. insufficient stock) throws and rolls back the whole
//      transaction: no partial orders, stock changes or cart clears.
//
// listUserOrders / getUserOrder always filter by the requesting user id, so
// one customer can never read another's orders.

import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient } from "@/app/generated/prisma/client";
import type { OrderStatus } from "@/app/generated/prisma/enums";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { checkoutSchema } from "@/lib/validation/order";

// Money policy: flat shipping per order; no tax configured (assumption, see
// docs/PROJECT_ARCHITECTURE.md §17). Tweak these constants to change pricing.
export const SHIPPING_COST = new Prisma.Decimal("5.00");
const TAX_RATE = new Prisma.Decimal("0");

export type OrderItemSnapshot = {
  productId: number;
  productName: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
};

export type OrderDetail = {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  createdAt: string;
  shipRecipient: string;
  shipLine1: string;
  shipLine2: string | null;
  shipCity: string;
  shipPostalCode: string;
  shipCountry: string;
  shipPhone: string | null;
  subtotal: string;
  tax: string;
  shippingCost: string;
  total: string;
  items: OrderItemSnapshot[];
};

export type OrderSummary = {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  total: string;
  createdAt: string;
  itemCount: number;
};

const orderDetailSelect = {
  id: true,
  orderNumber: true,
  status: true,
  createdAt: true,
  shipRecipient: true,
  shipLine1: true,
  shipLine2: true,
  shipCity: true,
  shipPostalCode: true,
  shipCountry: true,
  shipPhone: true,
  subtotal: true,
  tax: true,
  shippingCost: true,
  total: true,
  items: {
    select: {
      productId: true,
      productName: true,
      unitPrice: true,
      quantity: true,
    },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.OrderSelect;

type OrderRow = {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  createdAt: Date;
  shipRecipient: string;
  shipLine1: string;
  shipLine2: string | null;
  shipCity: string;
  shipPostalCode: string;
  shipCountry: string;
  shipPhone: string | null;
  subtotal: Prisma.Decimal;
  tax: Prisma.Decimal;
  shippingCost: Prisma.Decimal;
  total: Prisma.Decimal;
  items: { productId: number; productName: string; unitPrice: Prisma.Decimal; quantity: number }[];
};

function toOrderDetail(order: OrderRow): OrderDetail {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    createdAt: order.createdAt.toISOString(),
    shipRecipient: order.shipRecipient,
    shipLine1: order.shipLine1,
    shipLine2: order.shipLine2,
    shipCity: order.shipCity,
    shipPostalCode: order.shipPostalCode,
    shipCountry: order.shipCountry,
    shipPhone: order.shipPhone,
    subtotal: order.subtotal.toString(),
    tax: order.tax.toString(),
    shippingCost: order.shippingCost.toString(),
    total: order.total.toString(),
    items: order.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      unitPrice: item.unitPrice.toString(),
      quantity: item.quantity,
      lineTotal: item.unitPrice.mul(item.quantity).toString(),
    })),
  };
}

type CartLineForCheckout = {
  quantity: number;
  product: { id: number; name: string; price: Prisma.Decimal; stock: number; isActive: boolean };
};

function toOrderSummary(row: { id: number; orderNumber: string; status: OrderStatus; createdAt: Date; total: Prisma.Decimal; items: { quantity: number }[] }): OrderSummary {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    status: row.status,
    total: row.total.toString(),
    createdAt: row.createdAt.toISOString(),
    itemCount: row.items.reduce((sum, item) => sum + item.quantity, 0),
  };
}

// Human-readable order reference, decoupled from the integer PK
// (docs/PROJECT_ARCHITECTURE.md §7.2), e.g. MT-20260813-000123.
function finalOrderNumber(datePart: string, orderId: number): string {
  return `MT-${datePart}-${String(orderId).padStart(6, "0")}`;
}

// Creates an order from the user's current cart. Everything is re-validated
// server-side; nothing in `input` can influence prices, totals, identity or
// stock. Returns the created order with its snapshots.
export async function createOrder(userId: number, input: unknown, db: PrismaClient = prisma): Promise<OrderDetail> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid shipping details.", 400);
  }
  const address = parsed.data;

  const cart = await db.cart.findUnique({
    where: { userId },
    include: { items: { select: { quantity: true, product: { select: { id: true, name: true, price: true, stock: true, isActive: true } } }, orderBy: { id: "asc" } } },
  });
  const lines: CartLineForCheckout[] = cart?.items ?? [];
  if (lines.length === 0) {
    throw new AppError("Your cart is empty.", 400);
  }

  // Friendly pre-check before opening the transaction; the real re-check
  // happens inside it (fresh reads + guarded decrement).
  for (const line of lines) {
    if (!line.product.isActive) {
      throw new AppError(`"${line.product.name}" is no longer available.`, 400);
    }
    if (line.product.stock < line.quantity) {
      throw new AppError(
        `Only ${line.product.stock} unit${line.product.stock === 1 ? "" : "s"} of "${line.product.name}" in stock.`,
        409,
      );
    }
  }

  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  return handleDbError(async () => {
    return db.$transaction(async (tx) => {
      // Re-read each product fresh and decrement stock atomically.
      const sold: { productId: number; name: string; price: Prisma.Decimal; quantity: number }[] = [];
      for (const line of lines) {
        const product = await tx.product.findUnique({ where: { id: line.product.id } });
        if (!product || !product.isActive) {
          throw new AppError(`"${line.product.name}" is no longer available.`, 400);
        }
        if (product.stock < line.quantity) {
          throw new AppError(`Only ${product.stock} unit${product.stock === 1 ? "" : "s"} of "${product.name}" in stock.`, 409);
        }

        // Guarded decrement: the update only matches rows with enough stock,
        // so a concurrent checkout cannot push stock below zero.
        const result = await tx.product.updateMany({
          where: { id: product.id, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        });
        if (result.count === 0) {
          throw new AppError(`Not enough stock for "${product.name}".`, 409);
        }
        sold.push({ productId: product.id, name: product.name, price: product.price, quantity: line.quantity });
      }

      // Server-side money math from the in-transaction fresh price reads, so the
      // order totals always equal the unit prices snapshotted on its items —
      // even if an admin updates the catalog between the cart read and the write.
      let subtotal = new Prisma.Decimal(0);
      for (const item of sold) {
        subtotal = subtotal.plus(item.price.mul(item.quantity));
      }
      const tax = subtotal.mul(TAX_RATE);
      const total = subtotal.plus(SHIPPING_COST).plus(tax);

      // Create the order with a provisional unique number first; the id is
      // needed to build the final human-readable reference.
      const order = await tx.order.create({
        data: {
          orderNumber: `MT-${datePart}-${randomUUID().slice(0, 8)}`,
          status: "PENDING",
          shipRecipient: address.recipient,
          shipLine1: address.line1,
          shipLine2: address.line2 ?? null,
          shipCity: address.city,
          shipPostalCode: address.postalCode,
          shipCountry: address.country,
          shipPhone: address.phone ?? null,
          subtotal,
          tax,
          shippingCost: SHIPPING_COST,
          total,
          userId,
          items: {
            create: sold.map((item) => ({
              productId: item.productId,
              productName: item.name,
              unitPrice: item.price,
              quantity: item.quantity,
            })),
          },
        },
      });

      const orderNumber = finalOrderNumber(datePart, order.id);
      const finalized = await tx.order.update({
        where: { id: order.id },
        data: { orderNumber },
        select: orderDetailSelect,
      });

      // Inventory audit trail for every unit sold.
      for (const item of sold) {
        await tx.inventoryEvent.create({
          data: { productId: item.productId, delta: -item.quantity, reason: `order ${orderNumber}` },
        });
      }

      // Persist the shipping address to the user's address book.
      await tx.userAddress.create({
        data: {
          userId,
          label: "Shipping",
          recipient: address.recipient,
          line1: address.line1,
          line2: address.line2 ?? null,
          city: address.city,
          postalCode: address.postalCode,
          country: address.country,
          phone: address.phone ?? null,
        },
      });

      // The cart is cleared only now — after the order has committed.
      await tx.cartItem.deleteMany({ where: { cart: { userId } } });

      return toOrderDetail(finalized);
    });
  });
}

// The current user's order history, newest first.
export async function listUserOrders(userId: number, db: PrismaClient = prisma): Promise<OrderSummary[]> {
  const rows = await db.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      createdAt: true,
      total: true,
      items: { select: { quantity: true } },
    },
  });
  return rows.map(toOrderSummary);
}

// A single order owned by `userId`. Returns null for an order that does not
// exist OR belongs to another user — callers surface that as a 404, so order
// numbers of other customers are indistinguishable from nonexistent ones.
export async function getUserOrder(userId: number, orderNumber: string, db: PrismaClient = prisma): Promise<OrderDetail | null> {
  const order = await db.order.findFirst({
    where: { orderNumber, userId },
    select: orderDetailSelect,
  });
  return order ? toOrderDetail(order) : null;
}

// Convenience for route handlers: like getUserOrder but throws a 404.
export async function requireUserOrder(userId: number, orderNumber: string, db: PrismaClient = prisma): Promise<OrderDetail> {
  const order = await getUserOrder(userId, orderNumber, db);
  if (!order) throw new NotFoundError("Order not found.");
  return order;
}
