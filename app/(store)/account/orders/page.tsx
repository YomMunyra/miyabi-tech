import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { listUserOrders } from "@/lib/services/checkout";
import { formatPrice } from "@/lib/format";
import { EmptyState } from "@/components/store/EmptyState";
import { StatusBadge } from "@/components/store/StatusBadge";

export const metadata: Metadata = { title: "Your orders — Miyabi Tech" };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" });
}

export default async function OrdersPage() {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const orders = await listUserOrders(user.id);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-16">
      <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Account</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your orders</h1>

      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No orders yet"
            message="When you place an order it will show up here with its status and total."
            actionHref="/products"
            actionLabel="Browse products"
          />
        </div>
      ) : (
        <ul className="mt-8 divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {orders.map((order) => (
            <li key={order.id}>
              <Link
                href={`/account/orders/${order.orderNumber}`}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-steel-50 dark:hover:bg-zinc-900"
              >
                <div>
                  <p className="font-mono text-sm font-semibold text-foreground">{order.orderNumber}</p>
                  <p className="mt-0.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {formatDate(order.createdAt)} · {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-semibold text-foreground">{formatPrice(order.total)}</span>
                  <StatusBadge status={order.status} />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
