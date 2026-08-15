import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { getCart } from "@/lib/services/cart";
import { SHIPPING_COST } from "@/lib/services/checkout";
import { Prisma } from "@/app/generated/prisma/client";
import { formatPrice } from "@/lib/format";
import { EmptyState } from "@/components/store/EmptyState";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout — Miyabi Tech" };

export default async function CheckoutPage() {
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/account/login?next=/checkout");
    throw error;
  }

  const cart = await getCart(user.id);

  if (cart.items.length === 0) {
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-16">
        <EmptyState
          title="Your cart is empty"
          message="Add something to your cart before checking out."
          actionHref="/products"
          actionLabel="Browse products"
        />
      </main>
    );
  }

  const subtotal = new Prisma.Decimal(cart.subtotal);
  const total = subtotal.plus(SHIPPING_COST);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <nav className="font-mono text-sm text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Home
        </Link>
        {" / "}
        <Link href="/cart" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Cart
        </Link>
        {" / "}
        <span className="text-foreground">Checkout</span>
      </nav>

      <div className="mt-4 border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Order</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Checkout</h1>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_20rem]">
        <section aria-labelledby="checkout-form-heading">
          <h2 id="checkout-form-heading" className="text-lg font-semibold tracking-tight text-foreground">
            Shipping details
          </h2>
          <div className="mt-4">
            <CheckoutForm />
          </div>
        </section>

        <aside className="h-fit rounded-md border border-zinc-200 p-5 lg:sticky lg:top-28 dark:border-zinc-800">
          <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
            Order summary
          </h2>

          <ul className="mt-4 space-y-3 font-mono text-sm">
            {cart.items.map((line) => (
              <li key={line.productId} className="flex justify-between gap-4">
                <span className="min-w-0 text-zinc-600 dark:text-zinc-400">
                  {line.quantity} × {line.product.name}
                </span>
                <span className="shrink-0 font-medium text-foreground">{formatPrice(line.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <dl className="mt-4 space-y-2 border-t border-zinc-200 pt-4 font-mono text-sm dark:border-zinc-800">
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Subtotal</dt>
              <dd className="font-medium text-foreground">{formatPrice(cart.subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-zinc-500 dark:text-zinc-400">Shipping</dt>
              <dd className="font-medium text-foreground">{formatPrice(SHIPPING_COST)}</dd>
            </div>
            <div className="flex justify-between gap-4 border-t border-zinc-200 pt-3 text-base dark:border-zinc-800">
              <dt className="font-semibold text-foreground">TOTAL</dt>
              <dd className="font-semibold text-foreground">{formatPrice(total)}</dd>
            </div>
          </dl>
        </aside>
      </div>
    </main>
  );
}
