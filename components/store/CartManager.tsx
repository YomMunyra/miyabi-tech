"use client";

// Client cart manager — renders each line as a hairline-separated invoice row
// with the product anchor, name/category metadata, a quantity stepper, a
// right-aligned line total and a remove action, and talks to the cart API
// (PATCH/DELETE with the CSRF token).
//
// After every successful mutation the page is refreshed (router.refresh()) so
// the server components re-render with fresh data: updated totals, the header
// badge, and removal of emptied lines.

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { formatPrice } from "@/lib/format";
import type { CartLine } from "@/lib/services/cart";
import { QuantityStepper } from "./QuantityStepper";
import { num } from "./styles";

// Client-safe thumbnail: renders the product photo when a URL is known, and
// falls back to a monogram on load error (the file can be removed server-side,
// and node:fs must never reach this client bundle).
function LineThumb({ name, imageUrl }: { name: string; imageUrl: string | null }) {
  const [failed, setFailed] = useState(false);
  const show = imageUrl !== null && !failed;
  return (
    <div className="relative aspect-[4/3] h-16 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-steel-50 dark:border-zinc-800 dark:bg-zinc-900">
      {show ? (
        // eslint-disable-next-line @next/next/no-img-element -- dynamic product image files
        <img
          src={imageUrl}
          alt={name}
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <span className="flex h-full w-full items-center justify-center font-mono text-xl font-bold text-steel-200 dark:text-zinc-700">
          {name.charAt(0).toUpperCase()}
        </span>
      )}
    </div>
  );
}

const link =
  "font-medium text-foreground hover:text-steel-700 hover:underline hover:underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

export function CartManager({ lines }: { lines: CartLine[] }) {
  const router = useRouter();
  const [csrfToken, setCsrfToken] = useState("");
  const [busyProductId, setBusyProductId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setCsrfToken(data.csrfToken ?? "");
      })
      .catch(() => {
        // Leave token empty; mutations surface the CSRF error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function mutate(path: string, init: RequestInit) {
    setError(null);
    try {
      const res = await fetch(path, {
        ...init,
        headers: { "X-CSRF-Token": csrfToken, ...(init.headers ?? {}) },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not update your cart.");
        return false;
      }
      router.refresh();
      return true;
    } catch {
      setError("Could not reach the server. Please try again.");
      return false;
    }
  }

  async function handleQuantityChange(productId: number, quantity: number) {
    setBusyProductId(productId);
    await mutate(`/api/cart/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    setBusyProductId(null);
  }

  async function handleRemove(productId: number) {
    setBusyProductId(productId);
    await mutate(`/api/cart/${productId}`, { method: "DELETE" });
    setBusyProductId(null);
  }

  return (
    <div>
      {error && (
        <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {lines.map((line) => {
          const disabled = busyProductId === line.productId;
          return (
            <li key={line.productId} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:gap-6">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <LineThumb name={line.product.name} imageUrl={line.product.imageUrl} />
                <div className="min-w-0">
                  <Link href={`/products/${line.product.slug}`} className={link}>
                    {line.product.name}
                  </Link>
                  <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {line.product.category.name} · {formatPrice(line.unitPrice)} each
                  </p>
                  {!line.product.isActive && (
                    <p className="mt-1 font-mono text-xs text-red-600 dark:text-red-400">
                      No longer available — remove it to continue.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 sm:justify-end sm:gap-6">
                <QuantityStepper
                  value={line.quantity}
                  max={Math.max(1, line.product.stock)}
                  disabled={disabled || !line.product.isActive}
                  onChange={(quantity) => handleQuantityChange(line.productId, quantity)}
                />
                <span className={`${num} w-28 text-right font-mono text-base font-semibold text-foreground`}>
                  {formatPrice(line.lineTotal)}
                </span>
                <button
                  type="button"
                  onClick={() => handleRemove(line.productId)}
                  disabled={disabled}
                  className="font-mono text-xs uppercase tracking-wide text-zinc-500 underline underline-offset-4 transition-colors hover:text-red-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:opacity-50 dark:text-zinc-400 dark:hover:text-red-400 dark:focus-visible:outline-steel-400"
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}