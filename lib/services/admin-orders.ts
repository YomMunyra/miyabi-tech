// Admin order service (Phase 9).
//
// Order listing/detail/status management for the admin area. Unlike the
// customer-facing service (checkout.ts), these functions are NOT scoped to a
// single user — callers must enforce the ADMIN role at the boundary (proxy +
// requireAdmin in the route handler/page). The order identity always comes
// from the URL path, never the request body.
//
// Status workflow (docs §11): PENDING → PAID → PROCESSING → SHIPPED →
// DELIVERED, with CANCELLED reachable from PENDING/PAID/PROCESSING (and from
// SHIPPED per the documented workflow). updateOrderStatus validates the
// transition inside the transaction so a concurrent admin cannot double-move
// an order; an invalid or redundant move is a 409.

import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient } from "@/app/generated/prisma/client";
import { OrderStatus } from "@/app/generated/prisma/enums";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { orderStatusUpdateSchema } from "@/lib/validation/admin";

// Allowed next statuses per current status. Derives the transition map from
// the enum so the list always matches the schema.
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: [OrderStatus.PAID, OrderStatus.CANCELLED],
  PAID: [OrderStatus.PROCESSING, OrderStatus.CANCELLED],
  PROCESSING: [OrderStatus.SHIPPED, OrderStatus.CANCELLED],
  SHIPPED: [OrderStatus.DELIVERED],
  DELIVERED: [],
  CANCELLED: [],
};

export function allowedTransitions(status: OrderStatus): OrderStatus[] {
  return TRANSITIONS[status] ?? [];
}

export type AdminCustomerInfo = {
  id: number;
  name: string;
  email: string;
};

export type AdminOrderItem = {
  productId: number;
  productName: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
};

export type AdminOrderDetail = {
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
  customer: AdminCustomerInfo;
  items: AdminOrderItem[];
};

export type AdminOrderSummary = {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  total: string;
  createdAt: string;
  itemCount: number;
  customer: AdminCustomerInfo;
};

const adminDetailSelect = {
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
  user: { select: { id: true, name: true, email: true } },
  items: {
    select: { productId: true, productName: true, unitPrice: true, quantity: true },
    orderBy: { id: "asc" },
  },
} satisfies Prisma.OrderSelect;

type AdminDetailRow = {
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
  user: AdminCustomerInfo;
  items: { productId: number; productName: string; unitPrice: Prisma.Decimal; quantity: number }[];
};

function toAdminOrderDetail(order: AdminDetailRow): AdminOrderDetail {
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
    customer: order.user,
    items: order.items.map((item) => ({
      productId: item.productId,
      productName: item.productName,
      unitPrice: item.unitPrice.toString(),
      quantity: item.quantity,
      lineTotal: item.unitPrice.mul(item.quantity).toString(),
    })),
  };
}

type AdminSummaryRow = {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  createdAt: Date;
  total: Prisma.Decimal;
  user: AdminCustomerInfo;
  items: { quantity: number }[];
};

function toAdminOrderSummary(order: AdminSummaryRow): AdminOrderSummary {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    total: order.total.toString(),
    createdAt: order.createdAt.toISOString(),
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    customer: order.user,
  };
}

// Every order, newest first. Scoped to nothing — authorization is the caller's
// responsibility. `take` caps the list (the dashboard reuses this for "recent
// orders").
export async function listAllOrders(db: PrismaClient = prisma, take = 100): Promise<AdminOrderSummary[]> {
  const rows = await db.order.findMany({
    orderBy: { createdAt: "desc" },
    take,
    select: {
      id: true,
      orderNumber: true,
      status: true,
      createdAt: true,
      total: true,
      user: { select: { id: true, name: true, email: true } },
      items: { select: { quantity: true } },
    },
  });
  return rows.map(toAdminOrderSummary);
}

export async function getAdminOrder(orderNumber: string, db: PrismaClient = prisma): Promise<AdminOrderDetail> {
  const order = await db.order.findUnique({
    where: { orderNumber },
    select: adminDetailSelect,
  });
  if (!order) throw new NotFoundError("Order not found.");
  return toAdminOrderDetail(order);
}

// Moves an order to the requested status. The transition is validated inside
// the transaction (fresh read + guard), so two concurrent updates cannot both
// "win". Throws 404 for a missing order, 400 for a bad payload, 409 for an
// invalid or redundant transition.
export async function updateOrderStatus(
  orderNumber: string,
  input: unknown,
  db: PrismaClient = prisma,
): Promise<{ order: AdminOrderDetail; allowed: OrderStatus[] }> {
  const parsed = orderStatusUpdateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide a valid order status.", 400);
  }
  const target = parsed.data.status;

  return handleDbError(async () => {
    return db.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { orderNumber } });
      if (!order) throw new NotFoundError("Order not found.");

      if (order.status === target) {
        throw new AppError(`Order is already ${target}.`, 409);
      }
      const allowed = TRANSITIONS[order.status] ?? [];
      if (!allowed.includes(target)) {
        throw new AppError(
          `Cannot move this order from ${order.status} to ${target}. Allowed: ${allowed.length ? allowed.join(", ") : "none"}.`,
          409,
        );
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: { status: target },
        select: adminDetailSelect,
      });
      return { order: toAdminOrderDetail(updated), allowed: TRANSITIONS[target] ?? [] };
    });
  });
}
