// Storefront footer: brand blurb plus shop and account links. Rendered by the
// store layout so every storefront page shares it.

import Link from "next/link";

const heading =
  "font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400";
const item = "text-sm text-zinc-600 transition-colors hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:text-zinc-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

export function StoreFooter() {
  return (
    <footer className="border-t border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="font-mono text-sm font-bold uppercase tracking-widest text-foreground">Miyabi Tech</p>
          <p className="mt-2 max-w-xs text-sm text-zinc-600 dark:text-zinc-400">
            Gaming and computer electronics, curated for students and enthusiasts.
          </p>
        </div>
        <div>
          <h2 className={heading}>Shop</h2>
          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/products" className={item}>
                All products
              </Link>
            </li>
            <li>
              <Link href="/categories" className={item}>
                Categories
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className={heading}>Account</h2>          <ul className="mt-3 space-y-2">
            <li>
              <Link href="/account" className={item}>
                Your account
              </Link>
            </li>
            <li>
              <Link href="/account/orders" className={item}>
                Your orders
              </Link>
            </li>
            <li>
              <Link href="/account/login" className={item}>
                Sign in
              </Link>
            </li>
            <li>
              <Link href="/account/register" className={item}>
                Create an account
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-zinc-200 py-4 text-center text-xs text-zinc-500 dark:border-zinc-800">
        © {new Date().getFullYear()} Miyabi Tech. University project.
      </div>
    </footer>
  );
}
