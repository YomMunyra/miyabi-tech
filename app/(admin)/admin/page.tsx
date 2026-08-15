import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { getDashboardStats } from "@/lib/services/stats";
import { listLowStockProducts } from "@/lib/services/inventory";
import { formatPrice, formatShortDate } from "@/lib/format";
import { num } from "@/components/admin/styles";
import { AdminTable, tableBody, tableCell, tableHeader, tableRow } from "@/components/admin/AdminTable";
import { StatusBadge } from "@/components/store/StatusBadge";
import { OrderStatus } from "@/app/generated/prisma/enums";
import { LOW_STOCK_THRESHOLD, stockStatus } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Admin — Miyabi Tech",
};

const panel = "rounded-md border border-zinc-200 p-4 dark:border-zinc-800";
const sectionLabel = "font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400";
const link = "font-medium text-foreground underline-offset-2 hover:text-steel-700 hover:underline dark:hover:text-steel-400";

// Per-status bar tint for the distribution strip (mirrors StatusBadge
// semantics, defined admin-locally so the shared storefront badge is untouched).
const STATUS_FILL: Record<OrderStatus, string> = {
  PENDING: "bg-amber-400",
  PAID: "bg-sky-400",
  PROCESSING: "bg-slate-400",
  SHIPPED: "bg-steel-500 dark:bg-steel-400",
  DELIVERED: "bg-emerald-500 dark:bg-emerald-400",
  CANCELLED: "bg-red-400",
};

const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: "Pending",
  PAID: "Paid",
  PROCESSING: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export default async function AdminPage() {
  // Server-side authorization. The proxy gates /admin, but this page re-checks
  // the session AND the role from the database — hiding the nav link is not
  // enough, and middleware alone is never trusted.
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const [stats, lowStock] = await Promise.all([getDashboardStats(), listLowStockProducts()]);

  const totalOrders = Object.values(stats.orderCountByStatus).reduce((sum, count) => sum + (count ?? 0), 0);

  const todayMetrics = [
    { label: "Revenue", value: formatPrice(stats.totalRevenue), note: "excludes cancelled" },
    { label: "Orders", value: String(stats.orderCount), note: "all statuses" },
    { label: "Average order", value: formatPrice(stats.avgOrderValue), note: "paid orders" },
    { label: "Units sold", value: String(stats.unitsSold), note: "excludes cancelled" },
  ];

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-5 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Dashboard</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Operations overview</h1>
      </div>

      <section className="mt-8">
        <h2 className={sectionLabel}>Today</h2>
        <div className="mt-3 grid grid-cols-1 gap-px overflow-hidden rounded-md border border-zinc-200 bg-zinc-200 dark:border-zinc-800 dark:bg-zinc-800 sm:grid-cols-2 lg:grid-cols-4">
          {todayMetrics.map((metric) => (
            <div key={metric.label} className="bg-white p-4 dark:bg-zinc-900">
              <p className="font-mono text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{metric.label}</p>
              <p className={`mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground ${num} lg:text-3xl`}>{metric.value}</p>
              <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">{metric.note}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8">
        <h2 className={sectionLabel}>Order activity</h2>
        <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className={`${panel} lg:col-span-1`}>
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Status distribution</h3>
            <ul className="mt-4 flex flex-col gap-4">
              {Object.values(OrderStatus).map((status) => {
                const count = stats.orderCountByStatus[status] ?? 0;
                const pct = totalOrders > 0 ? Math.round((count / totalOrders) * 100) : 0;
                return (
                  <li key={status}>
                    <div className="flex items-baseline justify-between gap-2 font-mono text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400">{STATUS_LABEL[status]}</span>
                      <span className={`${num} font-medium text-foreground`}>{count}</span>
                    </div>
                    <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <div aria-hidden="true" className={`h-full rounded-full ${STATUS_FILL[status]}`} style={{ width: `${pct}%` }} />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={`${panel} lg:col-span-2`}>
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Recent orders</h3>
              <Link href="/admin/orders" className="font-mono text-sm text-steel-700 underline underline-offset-4 dark:text-steel-400">
                View all
              </Link>
            </div>
            {stats.recentOrders.length === 0 ? (
              <p className="mt-3 font-mono text-sm text-zinc-500 dark:text-zinc-400">No orders yet.</p>
            ) : (
              <AdminTable minWidth="640px">
                <thead className={tableHeader}>
                  <tr>
                    <th scope="col" className={tableCell}>Order</th>
                    <th scope="col" className={tableCell}>Customer</th>
                    <th scope="col" className={`${tableCell} text-right`}>Total</th>
                    <th scope="col" className={tableCell}>Status</th>
                    <th scope="col" className={tableCell}>Date</th>
                  </tr>
                </thead>
                <tbody className={tableBody}>
                  {stats.recentOrders.map((order) => (
                    <tr key={order.id} className={tableRow}>
                      <td className={tableCell}>
                        <Link href={`/admin/orders/${order.orderNumber}`} className={`font-mono font-medium ${link}`}>
                          {order.orderNumber}
                        </Link>
                        <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">
                          {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                        </span>
                      </td>
                      <td className={tableCell}>
                        <span className="font-medium text-foreground">{order.customer.name}</span>
                      </td>
                      <td className={`${tableCell} text-right`}>
                        <span className={`font-mono font-medium text-foreground ${num}`}>{formatPrice(order.total)}</span>
                      </td>
                      <td className={tableCell}>
                        <StatusBadge status={order.status} />
                      </td>
                      <td className={`${tableCell} font-mono text-xs text-zinc-500 dark:text-zinc-400`}>
                        {formatShortDate(order.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </AdminTable>
            )}
          </div>
        </div>
      </section>

      <section className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className={panel}>
          <h2 className={sectionLabel}>Low stock</h2>
          {lowStock.length === 0 ? (
            <p className="mt-3 font-mono text-sm text-zinc-500 dark:text-zinc-400">
              No products currently below the low-stock threshold.
            </p>
          ) : (
            <ul className="mt-3 flex flex-col divide-y divide-zinc-100 dark:divide-zinc-800">
              {lowStock.map((product) => {
                const status = stockStatus(product.stock);
                const fill = product.stock === 0 ? 100 : Math.min(100, Math.round((product.stock / LOW_STOCK_THRESHOLD) * 100));
                return (
                  <li key={product.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
                    <Link href={`/admin/inventory/${product.id}`} className={`min-w-0 ${link}`}>
                      {product.name}
                    </Link>
                    <div className="ml-auto flex shrink-0 items-center gap-3">
                      <div className="h-1 w-16 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800" role="img" aria-label={`${product.stock} units in stock`}>
                        <div
                          aria-hidden="true"
                          className={`h-full rounded-full ${status === "out" ? "bg-red-400" : "bg-amber-400"}`}
                          style={{ width: `${fill}%` }}
                        />
                      </div>
                      <span className={`${num} font-mono text-sm font-medium text-foreground`}>{product.stock}</span>
                      <span className={`font-mono text-xs uppercase tracking-wide ${status === "out" ? "text-red-600 dark:text-red-400" : "text-amber-700 dark:text-amber-300"}`}>
                        {status === "out" ? "Out" : "Low"}
                      </span>
                      <Link href={`/admin/inventory/${product.id}`} className="font-mono text-xs font-semibold text-steel-700 underline underline-offset-4 dark:text-steel-400">
                        History
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className={panel}>
          <h2 className={sectionLabel}>Top products</h2>
          {stats.topProducts.length === 0 ? (
            <p className="mt-3 font-mono text-sm text-zinc-500 dark:text-zinc-400">Nothing sold yet.</p>
          ) : (
            <ol className="mt-3">
              {stats.topProducts.map((product, index) => (
                <li key={product.productId} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-zinc-100 py-2.5 first:border-t-0 dark:border-zinc-800">
                  <span className="w-6 shrink-0 font-mono text-sm text-zinc-400 dark:text-zinc-500">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <Link href={`/admin/products?highlight=${product.productId}`} className={`min-w-0 ${link}`}>
                    {product.name}
                  </Link>
                  <span className={`ml-auto shrink-0 font-mono text-sm ${num} text-zinc-500 dark:text-zinc-400`}>{product.quantity}</span>
                  <span className="shrink-0 font-mono text-xs text-zinc-400 dark:text-zinc-500">units</span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  );
}