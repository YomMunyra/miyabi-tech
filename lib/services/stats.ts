// Admin dashboard statistics service (Phase 9).
//
// All revenue is computed server-side as Prisma.Decimal from the ORDER TOTALS
// snapshot (never the current product prices) — the dashboard reflects what
// was actually charged at checkout. CANCELLED orders are excluded from revenue,
// units sold and average order value, matching the customer-facing totals.
// Nothing from the client influences these numbers.

import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient } from "@/app/generated/prisma/client";
import { OrderStatus } from "@/app/generated/prisma/enums";
import { listAllOrders, AdminOrderSummary } from "@/lib/services/admin-orders";

export type DashboardStats = {
  totalRevenue: string;
  orderCount: number;
  avgOrderValue: string;
  unitsSold: number;
  orderCountByStatus: Record<OrderStatus, number>;
  topProducts: { productId: number; name: string; quantity: number }[];
  recentOrders: AdminOrderSummary[];
};

export async function getDashboardStats(db: PrismaClient = prisma): Promise<DashboardStats> {
  const [revenueAgg, orderCount, soldAgg, byStatus, topAgg, recentOrders] = await Promise.all([
    db.order.aggregate({
      where: { status: { not: "CANCELLED" } },
      _sum: { total: true },
      _count: true,
    }),
    db.order.count(),
    db.orderItem.aggregate({
      where: { order: { status: { not: "CANCELLED" } } },
      _sum: { quantity: true },
    }),
    db.order.groupBy({ by: ["status"], orderBy: { status: "asc" }, _count: { _all: true } }),
    db.orderItem.groupBy({
      by: ["productId"],
      where: { order: { status: { not: "CANCELLED" } } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    listAllOrders(db, 6),
  ]);

  const totalRevenue = revenueAgg._sum.total ?? new Prisma.Decimal(0);
  const completedOrderCount = revenueAgg._count;
  const avgOrderValue = completedOrderCount > 0 ? totalRevenue.dividedBy(completedOrderCount) : new Prisma.Decimal(0);

  const orderCountByStatus = Object.fromEntries(
    Object.values(OrderStatus).map((status) => [status, 0]),
  ) as Record<OrderStatus, number>;
  for (const group of byStatus) {
    orderCountByStatus[group.status] = group._count._all;
  }

  const productIds = topAgg.map((group) => group.productId);
  const products = productIds.length
    ? await db.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true },
      })
    : [];
  const nameById = new Map(products.map((product) => [product.id, product.name]));
  const topProducts = topAgg.map((group) => ({
    productId: group.productId,
    name: nameById.get(group.productId) ?? "Unknown product",
    quantity: group._sum.quantity ?? 0,
  }));

  return {
    totalRevenue: totalRevenue.toString(),
    orderCount,
    avgOrderValue: avgOrderValue.toString(),
    unitsSold: soldAgg._sum.quantity ?? 0,
    orderCountByStatus,
    topProducts,
    recentOrders,
  };
}
