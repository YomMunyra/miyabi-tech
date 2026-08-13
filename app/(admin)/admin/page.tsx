import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { getDashboardStats } from "@/lib/services/stats";
import { listLowStockProducts } from "@/lib/services/inventory";
import { StatusBadge } from "@/components/store/StatusBadge";
import { LogoutButton } from "@/components/auth/logout-button";

export const metadata: Metadata = {
  title: "Admin — Miyabi Tech",
};

const card =
  "rounded-lg border border-zinc-200 p-4 dark:border-zinc-800";

export default async function AdminPage() {
  // Server-side authorization. The proxy gates /admin, but this page re-checks
  // the session AND the role from the database — hiding the nav link is not
  // enough, and middleware alone is never trusted.
  let user;
  try {
    user = await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const [stats, lowStock] = await Promise.all([getDashboardStats(), listLowStockProducts()]);

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Dashboard</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Signed in as {user.name} ({user.email}) with role {user.role}.
          </p>
        </div>
        <LogoutButton />
      </div>

      <section className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className={card}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Total revenue</h2>
          <p className="mt-2 text-2xl font-semibold text-foreground">${stats.totalRevenue}</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">excludes cancelled orders</p>
        </div>
        <div className={card}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Orders</h2>
          <p className="mt-2 text-2xl font-semibold text-foreground">{stats.orderCount}</p>
          <div className="mt-1 flex flex-wrap gap-1">
            {Object.entries(stats.orderCountByStatus).map(([status, count]) =>
              count > 0 ? (
                <span key={status} className="text-xs text-zinc-500 dark:text-zinc-400">
                  {count} {status.toLowerCase()}
                </span>
              ) : null,
            )}
          </div>
        </div>
        <div className={card}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Avg order value</h2>
          <p className="mt-2 text-2xl font-semibold text-foreground">${stats.avgOrderValue}</p>
        </div>
        <div className={card}>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-zinc-500">Units sold</h2>
          <p className="mt-2 text-2xl font-semibold text-foreground">{stats.unitsSold}</p>
        </div>
      </section>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className={`${card} lg:col-span-2`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Recent orders</h2>
            <Link href="/admin/orders" className="text-sm text-zinc-600 underline-offset-2 hover:underline dark:text-zinc-400">
              View all
            </Link>
          </div>
          {stats.recentOrders.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">No orders yet.</p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
              {stats.recentOrders.map((order) => (
                <li key={order.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                  <Link
                    href={`/admin/orders/${order.orderNumber}`}
                    className="font-medium text-foreground underline-offset-2 hover:underline"
                  >
                    {order.orderNumber}
                  </Link>
                  <span className="text-zinc-500 dark:text-zinc-400">{order.customer.name}</span>
                  <span className="ml-auto font-medium text-foreground">${order.total}</span>
                  <StatusBadge status={order.status} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className={card}>
          <h2 className="text-sm font-semibold text-foreground">Top products</h2>
          {stats.topProducts.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">Nothing sold yet.</p>
          ) : (
            <ol className="mt-3 flex flex-col gap-2 text-sm">
              {stats.topProducts.map((product, index) => (
                <li key={product.productId} className="flex items-center gap-2">
                  <span className="w-4 text-zinc-400">{index + 1}</span>
                  <Link href={`/admin/products?highlight=${product.productId}`} className="font-medium text-foreground underline-offset-2 hover:underline">
                    {product.name}
                  </Link>
                  <span className="ml-auto text-zinc-500 dark:text-zinc-400">{product.quantity} sold</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {lowStock.length > 0 && (
        <section className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-900/20">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
            Needs restocking ({lowStock.length})
          </h2>
          <ul className="mt-2 flex flex-col gap-1">
            {lowStock.map((product) => (
              <li key={product.id} className="flex flex-wrap items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
                <span className="font-medium">{product.name}</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {product.stock === 0 ? "out of stock" : `${product.stock} left`}
                </span>
                <Link href={`/admin/inventory/${product.id}`} className="underline">
                  History
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
