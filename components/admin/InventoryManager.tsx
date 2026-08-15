"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { stockStatus } from "@/lib/storefront";
import type { StockStatus } from "@/lib/storefront";
import { buttonPrimary, input, label, num } from "@/components/admin/styles";
import { AdminTable, tableBody, tableCell, tableHeader, tableRow } from "@/components/admin/AdminTable";
import { EmptyState } from "@/components/store/EmptyState";

// Client-side inventory manager for the admin area (Phase 8).
//
// Renders every product with its current stock + status badge, an inline
// "adjust stock" form (signed delta + required reason), and a link to the
// product's full audit history. Every adjustment hits the admin API with the
// CSRF token; the server persists the change and its InventoryEvent before the
// UI updates (no fake states). The signed delta is enforced server-side — the
// client only supplies the number, and the server guarantees the result never
// goes negative.

export type InventoryRow = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  stock: number;
  isActive: boolean;
  categoryName: string;
};

function stockBadge(stock: number) {
  const status = stockStatus(stock);
  if (status === "out") {
    return (
      <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700 dark:bg-red-900/40 dark:text-red-300">
        Out of stock
      </span>
    );
  }
  if (status === "low") {
    return (
      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
        Low stock ({stock} left)
      </span>
    );
  }
  return (
    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">
      In stock
    </span>
  );
}

// Display-only scale for the stock bar: the bar reads full at this many units
// so real single/double-digit stock levels stay visible. Strictly a visual
// ceiling — it never changes stock values or the MAX_STOCK validation ceiling.
const STOCK_BAR_FULL = 100;

function stockFill(status: StockStatus): string {
  if (status === "low") return "bg-amber-400";
  if (status === "out") return "bg-red-400";
  return "bg-steel-500 dark:bg-steel-400";
}

export function InventoryManager({ products }: { products: InventoryRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<InventoryRow[]>(products);
  const [csrfToken, setCsrfToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setCsrfToken(data.csrfToken ?? "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleAdjust(event: React.FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPendingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/inventory/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          delta: form.get("delta"),
          reason: form.get("reason"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        return;
      }
      const product = data.product as { id: number; stock: number } | undefined;
      if (product) {
        setRows((prev) => prev.map((row) => (row.id === product.id ? { ...row, stock: product.stock } : row)));
      }
      event.currentTarget.reset();
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPendingId(null);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      {rows.length === 0 ? (
        <EmptyState compact title="No products yet" />
      ) : (
        <AdminTable minWidth="880px">
          <thead className={tableHeader}>
            <tr>
              <th scope="col" className={tableCell}>Product</th>
              <th scope="col" className={tableCell}>Status</th>
              <th scope="col" className={`${tableCell} text-right`}>Stock</th>
              <th scope="col" className={tableCell}>Adjust</th>
              <th scope="col" className={tableCell}>History</th>
            </tr>
          </thead>
          <tbody className={tableBody}>
            {rows.map((row) => {
              const status = stockStatus(row.stock);
              const pct = Math.min(100, Math.max(0, Math.round((row.stock / STOCK_BAR_FULL) * 100)));
              return (
                <tr key={row.id} className={tableRow}>
                  <td className={tableCell}>
                    <span className="font-medium text-foreground">{row.name}</span>
                    <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {row.categoryName} · SKU {row.sku}
                    </span>
                  </td>
                  <td className={tableCell}>
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-xs ${
                        row.isActive
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                          : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                      }`}
                    >
                      {row.isActive ? "ACTIVE" : "HIDDEN"}
                    </span>
                  </td>
                  <td className={tableCell}>
                    <div className="flex items-center justify-end gap-3">
                      <div
                        className="w-28 shrink-0"
                        role="img"
                        aria-label={`${row.stock} units in stock`}
                        title={`${row.stock} units in stock`}
                      >
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                          <div
                            aria-hidden="true"
                            className={`h-full rounded-full ${stockFill(status)}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <span className={`font-mono text-sm font-medium text-foreground ${num}`}>{row.stock}</span>
                    </div>
                    <span className="mt-1 block text-right">{stockBadge(row.stock)}</span>
                  </td>
                  <td className={tableCell}>
                    <form
                      onSubmit={(event) => handleAdjust(event, row.id)}
                      className="flex flex-wrap items-end gap-2"
                    >
                      <label className="flex flex-col gap-1">
                        <span className={label}>Change</span>
                        <input name="delta" type="number" required min="-1000000" max="1000000" step="1" placeholder="+/- units" className={`${input} w-24`} />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className={label}>Reason</span>
                        <input name="reason" required minLength={3} maxLength={500} placeholder="e.g. restock shipment INB-2041…" className={`${input} w-48`} />
                      </label>
                      <button type="submit" disabled={pendingId === row.id || !csrfToken} className={buttonPrimary}>
                        {pendingId === row.id ? "Applying…" : "Apply"}
                      </button>
                    </form>
                  </td>
                  <td className={tableCell}>
                    <Link
                      href={`/admin/inventory/${row.id}`}
                      className="font-mono text-sm font-medium text-foreground underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400"
                    >
                      History
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </AdminTable>
      )}
    </div>
  );
}
