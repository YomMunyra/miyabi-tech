// Admin customer service (Phase 9).
//
// Safe customer listing for the admin area. Only selected, non-sensitive
// fields are read from the database — `passwordHash` is never selected, so it
// cannot leak to the client. Aggregates are computed from the user's orders
// (revenue excludes CANCELLED orders, matching the dashboard's revenue rule).

import { prisma } from "@/lib/prisma";
import { Prisma, PrismaClient } from "@/app/generated/prisma/client";
import type { Role } from "@/app/generated/prisma/enums";

export type AdminCustomer = {
  id: number;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
  orderCount: number;
  totalSpent: string;
};

export async function listCustomers(db: PrismaClient = prisma): Promise<AdminCustomer[]> {
  const users = await db.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      createdAt: true,
      orders: { select: { total: true, status: true } },
    },
  });

  return users.map((user) => {
    const paid = user.orders.filter((order) => order.status !== "CANCELLED");
    const totalSpent = paid.reduce(
      (sum, order) => sum.plus(order.total),
      new Prisma.Decimal(0),
    );
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt.toISOString(),
      orderCount: user.orders.length,
      totalSpent: totalSpent.toString(),
    };
  });
}
