// Verifies the Phase 2 database foundation:
//   1. connects to SQLite through the Prisma Client + libsql adapter
//   2. confirms expected tables/models exist
//   3. reads seeded categories and products
//   4. resolves the expected relations (product -> category, product -> primary image)
//
// Run with: npm run db:check  (tsx scripts/verify-db.ts)

import { prisma } from "@/lib/prisma";

async function main() {
  console.log("\n[db-check] Connecting to SQLite via Prisma Client...");

  await prisma.$connect();
  console.log("[db-check] Connected.");

  const categoryCount = await prisma.category.count();
  const productCount = await prisma.product.count();
  const userCount = await prisma.user.count();
  const adminCount = await prisma.user.count({ where: { role: "ADMIN" } });

  console.log(`[db-check] categories=${categoryCount} products=${productCount} users=${userCount} (admins=${adminCount})`);

  if (categoryCount === 0) {
    throw new Error("No categories found — run `npm run db:seed` first.");
  }

  const category = await prisma.category.findFirst({
    include: { products: { take: 3 } },
  });
  console.log(
    `[db-check] Category '${category?.name}' has ${category?.products.length} products in first sample relation.`
  );

  const product = await prisma.product.findFirst({
    include: { category: true, images: { where: { isPrimary: true }, take: 1 } },
  });
  if (!product) {
    throw new Error("No products found — run `npm run db:seed` first.");
  }
  console.log(
    `[db-check] Product '${product.name}' -> category '${product.category.name}', price ${product.price}, ` +
      `stock ${product.stock}, primary image: ${product.images[0]?.url ?? "none"}.`
  );

  console.log("[db-check] All Phase 2 verification checks passed.\n");
  await prisma.$disconnect();
}

main().catch(async (error: unknown) => {
  console.error("[db-check] FAILED:", error);
  await prisma.$disconnect();
  process.exit(1);
});