import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@/lib/errors";
import { allowedTransitions, getAdminOrder } from "@/lib/services/admin-orders";
import { OrderStatusManager } from "@/components/admin/OrderStatusManager";
import { formatPrice } from "@/lib/format";

export const metadata: Metadata = {
  title: "Order detail — Admin",
};

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  // Server-side authorization (defense in depth — the proxy already gates
  // /admin, but the page re-checks the session + role from the database).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const { orderNumber } = await params;
  let order;
  try {
    order = await getAdminOrder(orderNumber);
  } catch (error) {
    // An unknown order reference renders the standard 404 (notFound), like the
    // customer-facing order page — it is not an unexpected error.
    if (error instanceof NotFoundError) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <Link href="/admin/orders" className="font-mono text-sm text-zinc-600 underline-offset-2 hover:text-steel-700 hover:underline dark:text-zinc-400 dark:hover:text-steel-400">
        ← Back to orders
      </Link>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-semibold tracking-tight text-foreground">{order.orderNumber}</h1>
          <p className="mt-1 font-mono text-sm text-zinc-600 dark:text-zinc-400">
            Placed {new Date(order.createdAt).toLocaleString()}
          </p>
        </div>
        <OrderStatusManager
          orderNumber={order.orderNumber}
          initialStatus={order.status}
          initialAllowed={allowedTransitions(order.status)}
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <section className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Customer</h2>
          <p className="mt-2 font-medium text-foreground">{order.customer.name}</p>
          <p className="font-mono text-sm text-zinc-600 dark:text-zinc-400">{order.customer.email}</p>
        </section>
        <section className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Shipping</h2>
          <p className="mt-2 text-sm text-foreground">{order.shipRecipient}</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {order.shipLine1}
            {order.shipLine2 ? `, ${order.shipLine2}` : ""}
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {order.shipCity}, {order.shipPostalCode}
          </p>
          <p className="font-mono text-sm text-zinc-600 dark:text-zinc-400">
            {order.shipCountry}
            {order.shipPhone ? ` · ${order.shipPhone}` : ""}
          </p>
        </section>
      </div>

      <section className="mt-4 overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 font-mono text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3 text-right">Unit price</th>
              <th className="px-4 py-3 text-right">Qty</th>
              <th className="px-4 py-3 text-right">Line total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {order.items.map((item, index) => (
              <tr key={`${item.productId}-${index}`}>
                <td className="px-4 py-3 font-medium text-foreground">{item.productName}</td>
                <td className="px-4 py-3 text-right font-mono text-zinc-600 dark:text-zinc-400">{formatPrice(item.unitPrice)}</td>
                <td className="px-4 py-3 text-right font-mono text-zinc-600 dark:text-zinc-400">{item.quantity}</td>
                <td className="px-4 py-3 text-right font-mono font-medium text-foreground">{formatPrice(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <div className="mt-4 flex flex-col items-end gap-1 font-mono text-sm">
        <p className="text-zinc-600 dark:text-zinc-400">
          Subtotal <span className="font-medium text-foreground">{formatPrice(order.subtotal)}</span>
        </p>
        <p className="text-zinc-600 dark:text-zinc-400">
          Shipping <span className="font-medium text-foreground">{formatPrice(order.shippingCost)}</span>
        </p>
        <p className="text-lg font-semibold text-foreground">
          Total <span>{formatPrice(order.total)}</span>
        </p>
      </div>
    </div>
  );
}
