import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getCart } from "@/lib/services/cart";
import { formatPrice } from "@/lib/format";
import { CartManager } from "@/components/store/CartManager";
import { buttonPrimary, eyebrow, num } from "@/components/store/styles";

export const metadata: Metadata = { title: "Your Cart — Miyabi Tech" };

export default async function CartPage() {
  const user = await requireUser();
  const cart = await getCart(user.id);

  if (cart.items.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-16 text-center">
        <p className={eyebrow}>Cart</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your cart is empty</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
          Nothing here yet. Browse the catalog and add something to get started.
        </p>
        <Link href="/products" className={`${buttonPrimary} mt-6 inline-flex`}>
          Browse products
        </Link>
      </div>
    );
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <nav className="font-mono text-sm text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Home
        </Link>
        {" / "}
        <span aria-current="page" className="text-foreground">Cart</span>
      </nav>

      <div className="mt-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className={eyebrow}>Cart</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your cart</h1>
        <p className={`${num} mt-1 font-mono text-sm text-zinc-500 dark:text-zinc-400`}>
          {cart.itemCount} {cart.itemCount === 1 ? "item" : "items"} from {cart.lineCount}{" "}
          {cart.lineCount === 1 ? "product" : "products"}
        </p>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <CartManager lines={cart.items} />

        <aside className="h-fit rounded-md border border-zinc-200 p-5 lg:sticky lg:top-28 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
            Order summary
          </h2>
          <dl className={`${num} mt-4 space-y-2 font-mono text-sm`}>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Subtotal</dt>
              <dd className="font-medium text-foreground">{formatPrice(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4 text-zinc-500 dark:text-zinc-400">
              <dt>Shipping</dt>
              <dd>Calculated at checkout</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <dt className="font-semibold text-foreground">TOTAL</dt>
              <dd className="font-semibold text-foreground">{formatPrice(cart.subtotal)}</dd>
            </div>
            <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <p className="font-mono text-xs text-zinc-500 dark:text-zinc-400">Excludes shipping.</p>
            </div>
          </dl>

          <Link href="/checkout" className={`${buttonPrimary} mt-5 block w-full text-center`}>
            Proceed to checkout
          </Link>
        </aside>
      </div>
    </main>
  );
}