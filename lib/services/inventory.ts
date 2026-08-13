// Inventory service layer (Phase 8).
//
// Admin-only stock adjustments with a full audit trail. Every change to
// `Product.stock` is recorded as an `InventoryEvent` (delta, reason, admin id):
//
//   - checkout already writes `order <orderNumber>` events (see checkout.ts),
//   - admin adjustments via /admin/inventory call `adjustStock`,
//   - admin product edits that change stock go through updateProduct, which
//     records a "product edit" event (see products.ts).
//
// `adjustStock` runs in ONE Prisma transaction and never lets stock go
// negative or exceed MAX_STOCK:
//
//   - the target product is re-read inside the transaction,
//   - the update is guarded (`WHERE stock >= -delta` for decrements,
//     `WHERE stock <= MAX_STOCK - delta` for increments) so a concurrent
//     checkout or adjustment cannot push stock out of the valid range — if
//     another transaction moved stock first, the guarded update matches 0 rows
//     and the whole adjustment rolls back with a 409,
//   - the `InventoryEvent` is created in the same transaction, so a stock
//     change can never exist without its audit record.

import { prisma } from "@/lib/prisma";
import type { PrismaClient } from "@/app/generated/prisma/client";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { inventoryAdjustSchema, MAX_STOCK } from "@/lib/validation/inventory";
import { LOW_STOCK_THRESHOLD } from "@/lib/storefront";

// Reason recorded when a product's stock is changed through the product edit
// form (lib/services/products.ts). Shared so the audit reads consistently.
export const PRODUCT_EDIT_REASON = (stock: number) => `stock set to ${stock} via product edit`;

export type InventoryEventSummary = {
  id: number;
  delta: number;
  reason: string;
  createdAt: string;
  admin: { id: number; name: string; email: string } | null;
};

function toInventoryEventSummary(event: {
  id: number;
  delta: number;
  reason: string;
  createdAt: Date;
  admin: { id: number; name: string; email: string } | null;
}): InventoryEventSummary {
  return {
    id: event.id,
    delta: event.delta,
    reason: event.reason,
    createdAt: event.createdAt.toISOString(),
    admin: event.admin,
  };
}

export type AdjustedProduct = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  stock: number;
  isActive: boolean;
  category: { id: number; name: string };
};

// Applies a signed stock change for a product, in one transaction, writing the
// audit event. `adminId` comes from the session (never the request body).
// Returns the updated product plus the created event.
export async function adjustStock(
  adminId: number,
  productId: number,
  input: unknown,
  db: PrismaClient = prisma,
): Promise<{ product: AdjustedProduct; event: InventoryEventSummary }> {
  const parsed = inventoryAdjustSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide a valid stock change (delta and reason).", 400);
  }
  const { delta, reason } = parsed.data;

  const select = {
    id: true,
    name: true,
    slug: true,
    sku: true,
    stock: true,
    isActive: true,
    category: { select: { id: true, name: true } },
  } as const;

  return handleDbError(async () => {
    return db.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) throw new NotFoundError("Product not found.");

      // Guarded update: the WHERE clause enforces the stock bounds atomically,
      // so a concurrent adjustment/checkout cannot race past the read above.
      const guard =
        delta < 0 ? { stock: { gte: -delta } } : delta > 0 ? { stock: { lte: MAX_STOCK - delta } } : {};
      const result = await tx.product.updateMany({
        where: { id: productId, ...guard },
        data: { stock: { increment: delta } },
      });
      if (result.count === 0) {
        const current = await tx.product.findUnique({ where: { id: productId }, select: { id: true, stock: true, name: true } });
        if (!current) throw new NotFoundError("Product not found.");
        if (delta < 0) {
          throw new AppError(`Cannot reduce "${current.name}" stock below zero (it has ${current.stock} in stock).`, 409);
        }
        throw new AppError(`Stock for "${current.name}" would exceed the maximum of ${MAX_STOCK}.`, 409);
      }

      const event = await tx.inventoryEvent.create({
        data: { productId, delta, reason, adminId },
        select: {
          id: true,
          delta: true,
          reason: true,
          createdAt: true,
          admin: { select: { id: true, name: true, email: true } },
        },
      });

      const updated = await tx.product.findUnique({ where: { id: productId }, select });
      if (!updated) throw new NotFoundError("Product not found.");

      return { product: updated, event: toInventoryEventSummary(event) };
    });
  });
}

// Products at or below the low-stock threshold (0 stock included), ascending
// by stock — the admin "needs restocking" indicator. The storefront renders
// the same rule via lib/storefront.ts `stockStatus`, so the indicator and the
// storefront badges always agree.
export async function listLowStockProducts(db: PrismaClient = prisma) {
  return db.product.findMany({
    where: { stock: { lte: LOW_STOCK_THRESHOLD } },
    orderBy: [{ stock: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      slug: true,
      sku: true,
      stock: true,
      isActive: true,
      category: { select: { id: true, name: true } },
    },
  });
}

// Full audit trail for one product, newest first. Throws 404 if the product
// does not exist.
export async function listInventoryHistory(
  productId: number,
  db: PrismaClient = prisma,
): Promise<{ product: AdjustedProduct; events: InventoryEventSummary[] }> {
  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      slug: true,
      sku: true,
      stock: true,
      isActive: true,
      category: { select: { id: true, name: true } },
    },
  });
  if (!product) throw new NotFoundError("Product not found.");

  const events = await db.inventoryEvent.findMany({
    where: { productId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      delta: true,
      reason: true,
      createdAt: true,
      admin: { select: { id: true, name: true, email: true } },
    },
  });

  return { product, events: events.map(toInventoryEventSummary) };
}
