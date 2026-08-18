import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { requireUserOrder } from "@/lib/services/checkout";
import { formatPrice } from "@/lib/format";
import { StatusBadge } from "@/components/store/StatusBadge";
import { PaymentPanel } from "@/components/store/PaymentPanel";
import { getUserOrderPayment } from "@/lib/services/payment";
import { num } from "@/components/store/styles";

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" });
}

export async function generateMetadata({ params }: { params: Promise<{ orderNumber: string }> }): Promise<Metadata> {
  const { orderNumber } = await params;
  return { title: `Order ${orderNumber} — Miyabi Tech` };
}

// Order detail + confirmation view.
//
// The order is only ever fetched scoped to the session user (requireUserOrder
// filters by userId), so an unknown orderNumber — or one belonging to another
// customer — renders the same 404. The `?confirmed=1` query flag (set by the
// checkout form after a successful POST) shows the order confirmation banner.
export default async function OrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ confirmed?: string }>;
}) {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const { orderNumber } = await params;
  const { confirmed } = await searchParams;
  const order = await requireUserOrder(user.id, orderNumber).catch(() => null);
  if (!order) notFound();

  // KHQR-D: customers pay their own still-pending orders. Computed only for
  // PENDING orders (already-paid/processing/… orders never render the panel);
  // the getter is ownership-scoped so another customer still 404s.
  const initialPayment = order.status === "PENDING" ? await getUserOrderPayment(user.id, orderNumber) : null;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
      {confirmed === "1" && (
        <div className="mb-6 rounded-md border border-steel-300 bg-steel-50 px-4 py-3 font-mono text-sm text-steel-900 dark:border-steel-800 dark:bg-steel-950 dark:text-steel-300">
          <p className="font-semibold uppercase tracking-wide">Order confirmed</p>
          <p className="mt-1">
            {order.orderNumber} has been placed — pay it with the Bakong KHQR below to get it into fulfillment.
          </p>
        </div>
      )}

      <nav className="font-mono text-sm text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/account" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Account
        </Link>
        {" / "}
        <Link href="/account/orders" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Orders
        </Link>
        {" / "}
        <span className="text-foreground">{order.orderNumber}</span>
      </nav>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-mono text-2xl font-semibold tracking-tight text-foreground">{order.orderNumber}</h1>
          <p className="mt-1 font-mono text-sm text-zinc-500 dark:text-zinc-400">
            Placed {formatDate(order.createdAt)}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <section className="rounded-md border border-zinc-200 p-5 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
            Shipping address
          </h2>
          <address className="mt-3 text-sm not-italic text-zinc-600 dark:text-zinc-400">
            <p className="font-medium text-foreground">{order.shipRecipient}</p>
            <p>{order.shipLine1}</p>
            {order.shipLine2 && <p>{order.shipLine2}</p>}
            <p>
              {order.shipCity}, {order.shipPostalCode}
            </p>
            <p>{order.shipCountry}</p>
            {order.shipPhone && <p>{order.shipPhone}</p>}
          </address>
        </section>

        <section className="rounded-md border border-zinc-200 p-5 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
            Order summary
          </h2>
          <dl className={`${num} mt-3 space-y-2 font-mono text-sm`}>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Subtotal</dt>
              <dd className="font-medium text-foreground">{formatPrice(order.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Shipping</dt>
              <dd className="font-medium text-foreground">{formatPrice(order.shippingCost)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <dt className="font-semibold text-foreground">TOTAL</dt>
              <dd className="font-semibold text-foreground">{formatPrice(order.total)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="mt-6 rounded-md border border-zinc-200 dark:border-zinc-800">
        <h2 className="border-b border-zinc-200 px-5 py-4 font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:border-zinc-800 dark:text-steel-400">
          Items
        </h2>
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {order.items.map((item, index) => (
            <li key={`${item.productId}-${index}`} className="flex items-center justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground">{item.productName}</p>
                <p className={`${num} mt-0.5 font-mono text-xs text-zinc-500 dark:text-zinc-400`}>
                  {item.quantity} × {formatPrice(item.unitPrice)}
                </p>
              </div>
              <span className={`${num} shrink-0 font-mono text-sm font-semibold text-foreground`}>{formatPrice(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
      </section>

      {order.status === "PENDING" && (
        <PaymentPanel
          orderNumber={order.orderNumber}
          total={order.total}
          initialPayment={initialPayment}
        />
      )}

      <p className="mt-6 font-mono text-sm">
        <Link href="/account/orders" className="font-medium text-steel-700 underline underline-offset-4 dark:text-steel-400">
          Back to all orders
        </Link>
      </p>
    </main>
  );
}
