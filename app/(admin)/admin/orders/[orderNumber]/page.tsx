import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "@/lib/errors";
import { allowedTransitions, getAdminOrder } from "@/lib/services/admin-orders";
import { OrderStatusManager } from "@/components/admin/OrderStatusManager";
import { OrderLifecycle } from "@/components/admin/OrderLifecycle";
import { PaymentInfoPanel } from "@/components/admin/PaymentInfoPanel";
import { getPaymentByOrder } from "@/lib/services/payment";
import { formatPrice, formatShortDateTime } from "@/lib/format";
import { num } from "@/components/admin/styles";
import { AdminTable, tableBody, tableCell, tableHeader, tableRow } from "@/components/admin/AdminTable";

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

  // Read-only KHQR payment record for this order (null when the order predates
  // KHQR or simply has no Payment — the panel renders the empty state). The
  // Payment is never mutated here and no Payment row is ever created to render
  // this page.
  const payment = await getPaymentByOrder(order.id);

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
      <Link href="/admin/orders" className="font-mono text-sm text-zinc-600 underline-offset-2 hover:text-steel-700 hover:underline dark:text-zinc-400 dark:hover:text-steel-400">
        ← Back to orders
      </Link>

      <div className="mt-2 flex flex-wrap items-end justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
        <div>
          <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Fulfillment</p>
          <h1 className="mt-1 font-mono text-3xl font-semibold tracking-tight text-foreground">{order.orderNumber}</h1>
          <p className="mt-1 font-mono text-sm text-zinc-600 dark:text-zinc-400">
            Placed {formatShortDateTime(order.createdAt)}
          </p>
        </div>
        <OrderStatusManager
          orderNumber={order.orderNumber}
          initialStatus={order.status}
          initialAllowed={allowedTransitions(order.status)}
        />
      </div>

      <OrderLifecycle status={order.status} />

      <section className="mt-6 grid grid-cols-1 overflow-hidden rounded-md border border-zinc-200 sm:grid-cols-2 dark:border-zinc-800">
        <div className="border-b border-zinc-200 p-4 sm:border-b-0 sm:border-r dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Customer</h2>
          <p className="mt-2 font-medium text-foreground">{order.customer.name}</p>
          <p className="font-mono text-sm text-zinc-600 dark:text-zinc-400">{order.customer.email}</p>
        </div>
        <div className="p-4">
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
        </div>
      </section>

      <PaymentInfoPanel payment={payment} />

      <section className="mt-6">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Order items</h2>
        <AdminTable minWidth="640px">
          <thead className={tableHeader}>
            <tr>
              <th scope="col" className={tableCell}>Item</th>
              <th scope="col" className={`${tableCell} text-right`}>Unit price</th>
              <th scope="col" className={`${tableCell} text-right`}>Qty</th>
              <th scope="col" className={`${tableCell} text-right`}>Line total</th>
            </tr>
          </thead>
          <tbody className={tableBody}>
            {order.items.map((item, index) => (
              <tr key={`${item.productId}-${index}`} className={tableRow}>
                <td className={`${tableCell} font-medium text-foreground`}>{item.productName}</td>
                <td className={`${tableCell} text-right font-mono font-medium text-foreground ${num}`}>{formatPrice(item.unitPrice)}</td>
                <td className={`${tableCell} text-right font-mono text-zinc-600 dark:text-zinc-400 ${num}`}>{item.quantity}</td>
                <td className={`${tableCell} text-right font-mono font-medium text-foreground ${num}`}>{formatPrice(item.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      </section>

      <section className="mt-6 flex justify-end">
        <dl className="w-full max-w-xs rounded-md border border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center justify-between gap-6 py-1 font-mono text-sm text-zinc-600 dark:text-zinc-400">
            <dt>Subtotal</dt>
            <dd className={`${num} font-medium text-foreground`}>{formatPrice(order.subtotal)}</dd>
          </div>
          <div className="flex items-center justify-between gap-6 py-1 font-mono text-sm text-zinc-600 dark:text-zinc-400">
            <dt>Shipping</dt>
            <dd className={`${num} font-medium text-foreground`}>{formatPrice(order.shippingCost)}</dd>
          </div>
          <div className="mt-2 flex items-center justify-between gap-6 border-t border-zinc-200 pt-3 dark:border-zinc-800">
            <dt className="font-mono text-sm font-semibold uppercase tracking-wide text-foreground">Total</dt>
            <dd className={`${num} text-lg font-semibold text-foreground`}>{formatPrice(order.total)}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}