// Integration tests for the admin dashboard statistics (Phase 9) against
// throw-away SQLite databases (one per test, so the global aggregates are
// deterministic).
//
// These verify the dashboard aggregates are computed server-side from the
// ORDER totals snapshot as Prisma.Decimal (never current product prices and
// never floats) and that CANCELLED orders are excluded from revenue, units
// sold and average order value.

import { describe, expect, it } from "vitest";
import { createTestDatabase } from "./helpers/test-db";
import { hashPassword } from "@/lib/password";
import type { OrderStatus } from "@/app/generated/prisma/enums";
import { getDashboardStats } from "@/lib/services/stats";

let sequence = 0;

async function withDb(run: (db: Awaited<ReturnType<typeof createTestDatabase>>["client"]) => Promise<void>) {
  const testDb = createTestDatabase();
  try {
    await run(testDb.client);
  } finally {
    testDb.cleanup();
  }
}

async function seed(user: Awaited<ReturnType<typeof createTestDatabase>>["client"]) {
  const customer = await user.user.create({
    data: { name: "Stats Buyer", email: `stats-${Date.now()}-${++sequence}@example.com`, passwordHash: await hashPassword("Secret123") },
  });
  const category = await user.category.create({
    data: { name: `Stats Cat ${Date.now()}`, slug: `stats-cat-${Date.now()}-${sequence}` },
  });
  return { userId: customer.id, categoryId: category.id };
}

async function seedProduct(user: Awaited<ReturnType<typeof createTestDatabase>>["client"], categoryId: number, name: string) {
  const n = ++sequence;
  return user.product.create({
    data: { name, slug: `${name.toLowerCase()}-${Date.now()}-${n}`, sku: `STATS-${Date.now()}-${n}`, price: 10, stock: 500, categoryId },
  });
}

async function createOrder(
  user: Awaited<ReturnType<typeof createTestDatabase>>["client"],
  userId: number,
  status: OrderStatus,
  total: string,
  items: { productId: number; quantity: number }[],
) {
  return user.order.create({
    data: {
      orderNumber: `MT-STATS-${Date.now()}-${++sequence}`,
      status,
      shipRecipient: "Ada Lovelace",
      shipLine1: "1 Analytical Engine Way",
      shipCity: "London",
      shipPostalCode: "SW1A 1AA",
      shipCountry: "United Kingdom",
      subtotal: total,
      tax: "0",
      shippingCost: "5.00",
      total,
      userId,
      items: {
        create: items.map((item, index) => ({
          productId: item.productId,
          productName: `Item ${index}`,
          unitPrice: "10.00",
          quantity: item.quantity,
        })),
      },
    },
  });
}

describe("getDashboardStats", () => {
  it("computes revenue, order count, average value and units sold from non-cancelled orders", async () => {
    await withDb(async (db) => {
      const { userId, categoryId } = await seed(db);
      const product = await seedProduct(db, categoryId, "Revenue GPU");

      // PENDING $100 (2 units), PAID $50 (1 unit), SHIPPED $30 (4 units),
      // CANCELLED $200 (99 units — must be ignored everywhere).
      await createOrder(db, userId, "PENDING", "100.00", [{ productId: product.id, quantity: 2 }]);
      await createOrder(db, userId, "PAID", "50.00", [{ productId: product.id, quantity: 1 }]);
      await createOrder(db, userId, "SHIPPED", "30.00", [{ productId: product.id, quantity: 4 }]);
      await createOrder(db, userId, "CANCELLED", "200.00", [{ productId: product.id, quantity: 99 }]);

      const stats = await getDashboardStats(db);

      expect(stats.totalRevenue).toBe("180");
      expect(stats.orderCount).toBe(4);
      expect(stats.avgOrderValue).toBe("60");
      expect(stats.unitsSold).toBe(7);
      expect(stats.orderCountByStatus.PENDING).toBe(1);
      expect(stats.orderCountByStatus.PAID).toBe(1);
      expect(stats.orderCountByStatus.SHIPPED).toBe(1);
      expect(stats.orderCountByStatus.CANCELLED).toBe(1);
      expect(stats.orderCountByStatus.PROCESSING).toBe(0);
    });
  });

  it("returns the top products by quantity sold (non-cancelled), capped at five", async () => {
    await withDb(async (db) => {
      const { userId, categoryId } = await seed(db);
      const products = await Promise.all(
        ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot"].map((name) => seedProduct(db, categoryId, name)),
      );
      const quantities = [10, 7, 5, 3, 2, 1];
      await createOrder(
        db,
        userId,
        "DELIVERED",
        "300.00",
        products.map((product, index) => ({ productId: product.id, quantity: quantities[index] })),
      );
      // A cancelled order with huge quantities must not affect the ranking.
      await createOrder(
        db,
        userId,
        "CANCELLED",
        "500.00",
        products.map((product) => ({ productId: product.id, quantity: 999 })),
      );

      const stats = await getDashboardStats(db);
      expect(stats.topProducts.map((row) => row.name)).toEqual(["Alpha", "Bravo", "Charlie", "Delta", "Echo"]);
      expect(stats.topProducts.map((row) => row.quantity)).toEqual([10, 7, 5, 3, 2]);
    });
  });

  it("returns recent orders newest first, capped at six", async () => {
    await withDb(async (db) => {
      const { userId, categoryId } = await seed(db);
      const product = await seedProduct(db, categoryId, "Recent GPU");
      const created: { orderNumber: string }[] = [];
      for (let i = 0; i < 8; i++) {
        created.push(await createOrder(db, userId, "PENDING", "10.00", [{ productId: product.id, quantity: 1 }]));
      }

      const stats = await getDashboardStats(db);
      expect(stats.recentOrders).toHaveLength(6);
      expect(stats.recentOrders[0].orderNumber).toBe(created[created.length - 1].orderNumber);
    });
  });

  it("returns zeroes on an empty database", async () => {
    await withDb(async (db) => {
      const stats = await getDashboardStats(db);
      expect(stats.totalRevenue).toBe("0");
      expect(stats.avgOrderValue).toBe("0");
      expect(stats.unitsSold).toBe(0);
      expect(stats.orderCount).toBe(0);
      expect(stats.topProducts).toEqual([]);
      expect(stats.recentOrders).toEqual([]);
    });
  });
});
