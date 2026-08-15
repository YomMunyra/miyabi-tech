import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listAllOrders } from "@/lib/services/admin-orders";
import { StatusBadge } from "@/components/store/StatusBadge";
import { formatPrice, formatShortDate } from "@/lib/format";
import { EmptyState } from "@/components/store/EmptyState";
import { AdminTable, tableBody, tableCell, tableHeader, tableRow } from "@/components/admin/AdminTable";
import { num } from "@/components/admin/styles";

export const metadata: Metadata = {
  title: "Orders — Admin",
};

export default async function AdminOrdersPage() {
  // Server-side authorization (defense in depth — the proxy already gates
  // /admin, but the page re-checks the session + role from the database).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const orders = await listAllOrders();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Fulfillment</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Orders</h1>
      </div>
      {orders.length === 0 ? (
        <div className="mt-4">
          <EmptyState compact title="No orders yet" />
        </div>
      ) : (
        <AdminTable>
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
            {orders.map((order) => (
              <tr key={order.id} className={tableRow}>
                <td className={tableCell}>
                  <Link
                    href={`/admin/orders/${order.orderNumber}`}
                    className="font-mono font-medium text-foreground underline-offset-2 hover:text-steel-700 hover:underline dark:hover:text-steel-400"
                  >
                    {order.orderNumber}
                  </Link>
                  <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                  </span>
                </td>
                <td className={tableCell}>
                  <span className="font-medium text-foreground">{order.customer.name}</span>
                  <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">{order.customer.email}</span>
                </td>
                <td className={`${tableCell} text-right`}>
                  <span className={`font-mono ${num} font-medium text-foreground`}>{formatPrice(order.total)}</span>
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
  );
}