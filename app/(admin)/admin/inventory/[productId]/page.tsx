import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listInventoryHistory } from "@/lib/services/inventory";
import { stockStatus } from "@/lib/storefront";

export const metadata: Metadata = {
  title: "Inventory history — Admin",
};

function deltaBadge(delta: number) {
  if (delta > 0) {
    return <span className="font-mono font-medium text-emerald-700 dark:text-emerald-400">+{delta}</span>;
  }
  return <span className="font-mono font-medium text-red-700 dark:text-red-400">{delta}</span>;
}

export default async function AdminInventoryHistoryPage({ params }: { params: Promise<{ productId: string }> }) {
  // Server-side authorization (defense in depth).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const productId = Number((await params).productId);
  let data: Awaited<ReturnType<typeof listInventoryHistory>> | null = null;
  if (Number.isInteger(productId) && productId > 0) {
    data = await listInventoryHistory(productId).catch(() => null);
  }

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Inventory history</h1>
        <p className="mt-4 font-mono text-sm text-zinc-500 dark:text-zinc-400">Product not found.</p>
      </div>
    );
  }

  const { product, events } = data;

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-8">
      <Link href="/admin/inventory" className="font-mono text-sm font-medium text-steel-700 underline underline-offset-4 dark:text-steel-400">
        ← Back to inventory
      </Link>

      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{product.name}</h1>
      <p className="mt-1 font-mono text-sm text-zinc-500 dark:text-zinc-400">
        {product.category.name} · SKU {product.sku} · Current stock {product.stock} (
        {stockStatus(product.stock) === "out" ? "out of stock" : stockStatus(product.stock) === "low" ? "low stock" : "in stock"})
      </p>

      <h2 className="mt-8 font-mono text-sm font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
        Audit history ({events.length})
      </h2>

      {events.length === 0 ? (
        <p className="mt-3 font-mono text-sm text-zinc-500 dark:text-zinc-400">
          No inventory changes recorded yet. Adjustments and stock changes made during checkout will appear here.
        </p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {events.map((event) => (
            <li key={event.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium">{deltaBadge(event.delta)}</span>
                <span className="font-mono text-sm text-zinc-700 dark:text-zinc-300">{event.reason}</span>
              </div>
              <div className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                {new Date(event.createdAt).toLocaleString()} · {event.admin ? event.admin.name : "System"}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
