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
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Cart</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your cart is empty</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          Nothing here yet. Browse the catalog and add something to get started.
        </p>
        <Link
          href="/products"
          className="mt-6 inline-block rounded-md bg-steel-700 px-6 py-3 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300"
        >
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Cart</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your cart</h1>
        <p className="mt-1 font-mono text-sm text-zinc-500 dark:text-zinc-400">
          {cart.lineCount} {cart.lineCount === 1 ? "item type" : "item types"} · {cart.itemCount}{" "}
          {cart.itemCount === 1 ? "unit" : "units"}
        </p>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <CartManager lines={cart.items} />

        <aside className="h-fit rounded-md border border-zinc-200 p-5 lg:sticky lg:top-28 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
            Order summary
          </h2>
          <dl className="mt-4 space-y-2 font-mono text-sm">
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
            <Link
              href="/checkout"
              className="block rounded-md bg-steel-700 px-6 py-3 text-center font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 disabled:opacity-60 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300"
            >
              Proceed to checkout
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
