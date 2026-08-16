"use client";

// Add-to-cart button used on the product detail page.
//
// Fetches a CSRF token on mount, then POSTs to /api/cart on click. The server
// validates the product and stock; if the user is not signed in the API returns
// 401 and we offer a sign-in link instead. On success the header badge is
// refreshed via router.refresh().

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export function AddToCartButton({
  productId,
  stock,
}: {
  productId: number;
  stock: number;
}) {
  const router = useRouter();
  const [csrfToken, setCsrfToken] = useState("");
  const [state, setState] = useState<"idle" | "pending" | "added">("idle");
  const [error, setError] = useState<string | null>(null);
  const [needLogin, setNeedLogin] = useState(false);

  const outOfStock = stock <= 0;

  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setCsrfToken(data.csrfToken ?? "");
      })
      .catch(() => {
        // Leave token empty; submit surfaces the CSRF error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleClick() {
    setState("pending");
    setError(null);
    setNeedLogin(false);

    try {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ productId, quantity: 1 }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setNeedLogin(true);
        setState("idle");
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Could not add to cart.");
        setState("idle");
        return;
      }

      setState("added");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
      setState("idle");
    }
  }

  const base =
    "w-full rounded-md px-6 py-3 font-mono text-sm font-semibold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:focus-visible:outline-steel-400";

  return (
    <div className="mt-6">
      <button
        type="button"
        onClick={handleClick}
        disabled={outOfStock || state === "pending" || !csrfToken}
        className={`${base} ${
          outOfStock
            ? "bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-500"
            : "bg-steel-700 text-white hover:bg-steel-800 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300"
        }`}
      >
        {outOfStock
          ? "Out of stock"
          : state === "pending"
            ? "Adding…"
            : state === "added"
              ? "Added to cart"
              : "Add to cart"}
      </button>

      {state === "added" && (
        <p role="status" className="mt-2 font-mono text-sm text-emerald-600 dark:text-emerald-400">
          Added to cart.{" "}
          <Link href="/cart" className="font-medium underline underline-offset-4">
            View cart
          </Link>
        </p>
      )}

      {needLogin && (
        <p role="status" className="mt-2 font-mono text-sm text-amber-600 dark:text-amber-400">
          Please{" "}
          <Link href="/account/login?next=/products" className="font-medium underline underline-offset-4">
            sign in
          </Link>{" "}
          to add items to your cart.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-2 font-mono text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
