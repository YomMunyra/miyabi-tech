import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCart } from "@/lib/services/cart";
import { formatPrice } from "@/lib/format";
import { CartManager } from "@/components/store/CartManager";

export const metadata: Metadata = { title: "Your Cart — Miyabi Tech" };

export default async function CartPage() {
  const user = await requireUser();
  const cart = await getCart(user.id);

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-foreground">Your cart is empty</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          Nothing here yet. Browse the catalog and add something to get started.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-block rounded-md bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-semibold text-foreground">Your cart</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        {cart.lineCount} {cart.lineCount === 1 ? "item type" : "item types"} · {cart.itemCount}{" "}
        {cart.itemCount === 1 ? "unit" : "units"}
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <CartManager lines={cart.items} />

        <aside className="h-fit rounded-lg border border-zinc-200 p-5 lg:sticky lg:top-28 dark:border-zinc-800">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            Order summary
          </h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Subtotal</dt>
              <dd className="font-medium text-foreground">{formatPrice(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-zinc-500 dark:text-zinc-400">
              <dt>Shipping</dt>
              <dd>Calculated at checkout</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <span className="block cursor-not-allowed rounded-md bg-zinc-300 px-6 py-3 text-center text-sm font-semibold text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400">
              Proceed to checkout
            </span>
            <p className="mt-3 text-center text-xs text-zinc-400 dark:text-zinc-500">
              Checkout arrives in Phase 7.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
