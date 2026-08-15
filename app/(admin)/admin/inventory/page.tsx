import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listLowStockProducts } from "@/lib/services/inventory";
import { listAdminProducts } from "@/lib/services/products";
import { InventoryManager } from "@/components/admin/InventoryManager";
import type { InventoryRow } from "@/components/admin/InventoryManager";
import { LOW_STOCK_THRESHOLD } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Inventory — Admin",
};

export default async function AdminInventoryPage() {
  // Server-side authorization (defense in depth — the proxy already gates
  // /admin, but the page re-checks the session + role from the database).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const [products, lowStock] = await Promise.all([listAdminProducts(), listLowStockProducts()]);

  const rows: InventoryRow[] = products.map((product) => ({
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    stock: product.stock,
    isActive: product.isActive,
    categoryName: product.category.name,
  }));

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Stock</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Inventory</h1>
      </div>
      <p className="mt-3 max-w-2xl font-mono text-sm text-zinc-600 dark:text-zinc-400">
        Adjust stock with a signed change and a reason. Every change is recorded in the product&apos;s audit
        history, and stock can never go below zero.
      </p>

      {lowStock.length > 0 && (
        <section className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-900/20">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
            Needs restocking ({lowStock.length})
          </h2>
          <ul className="mt-2 flex flex-col gap-1">
            {lowStock.map((product) => (
              <li key={product.id} className="flex flex-wrap items-center gap-2 font-mono text-sm text-amber-900 dark:text-amber-200">
                <span className="font-medium">{product.name}</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {product.stock === 0 ? "out of stock" : `${product.stock} left`}
                </span>
                <Link href={`/admin/inventory/${product.id}`} className="font-semibold underline underline-offset-4">
                  History
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-2 font-mono text-xs text-amber-700 dark:text-amber-300">
            Low-stock threshold: {LOW_STOCK_THRESHOLD} units (matches the storefront &quot;Only X left&quot; badge).
          </p>
        </section>
      )}

      <InventoryManager products={rows} />
    </div>
  );
}
