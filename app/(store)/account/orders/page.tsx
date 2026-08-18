import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { listUserOrders } from "@/lib/services/checkout";
import { formatPrice } from "@/lib/format";
import { EmptyState } from "@/components/store/EmptyState";
import { StatusBadge } from "@/components/store/StatusBadge";
import { eyebrow, num } from "@/components/store/styles";

export const metadata: Metadata = { title: "Your orders — Miyabi Tech" };

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric" });
}

const rowColumns = "sm:grid-cols-[minmax(0,1fr)_7rem_6.5rem_9.5rem] sm:gap-4";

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
      <nav className="font-mono text-sm text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/account" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Account
        </Link>
        {" / "}
        <span aria-current="page" className="text-foreground">Orders</span>
      </nav>

      <div className="mt-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className={eyebrow}>Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your orders</h1>
      </div>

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
        <div className="mt-6">
          <div
            className={`hidden items-center border-b border-zinc-200 pb-2 pr-4 font-mono text-xs font-medium uppercase tracking-wide text-zinc-500 sm:grid ${rowColumns} dark:border-zinc-800 dark:text-zinc-400`}
          >
            <span>Order</span>
            <span className="text-right">Total</span>
            <span className="text-right">Status</span>
            <span className="text-right">Date</span>
          </div>

          <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {orders.map((order) => (
              <li key={order.id}>
                <Link
                  href={`/account/orders/${order.orderNumber}`}
                  className={`flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-4 transition-colors hover:bg-steel-50 sm:grid sm:items-center ${rowColumns} sm:px-2 sm:hover:bg-transparent dark:hover:bg-zinc-900 sm:dark:hover:bg-transparent`}
                >
                  <div className="min-w-0">
                    <p className="font-mono text-sm font-semibold text-foreground">{order.orderNumber}</p>
                    <p className="mt-0.5 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="sm:hidden">{formatDate(order.createdAt)} · </span>
                      {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>
                  <span className={`${num} font-mono text-sm font-semibold text-foreground`}>
                    {formatPrice(order.total)}
                  </span>
                  <span className="flex justify-end">
                    <StatusBadge status={order.status} />
                  </span>
                  <span className={`${num} hidden font-mono text-sm text-zinc-500 sm:block sm:text-right dark:text-zinc-400`}>
                    {formatDate(order.createdAt)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </main>
  );
}