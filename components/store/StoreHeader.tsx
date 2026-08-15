// Storefront header: brand, main nav, header search, account/admin links and
// a category browse strip. Presentational — the layout passes in the current
// user and the categories so this component stays pure.
//
// The category strip gives one-tap category browsing from any page and scrolls
// horizontally on small screens (responsive layout).

import Link from "next/link";
import type { PublicUser } from "@/lib/auth";
import type { CategorySummary } from "@/lib/services/categories";
import { SearchBar } from "./SearchBar";
import { ThemeToggle } from "./ThemeToggle";
import { ActiveStoreLink } from "./ActiveStoreLink";

const link =
  "text-sm text-zinc-600 transition-colors hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:text-zinc-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

export function StoreHeader({
  user,
  categories,
  cartCount = 0,
}: {
  user: PublicUser | null;
  categories: CategorySummary[];
  cartCount?: number;
}) {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto w-full max-w-6xl px-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
          <Link href="/" className="font-mono text-sm font-bold uppercase tracking-widest text-foreground">
            Miyabi Tech
          </Link>

          <nav className="flex items-center gap-5" aria-label="Main navigation">
            <ActiveStoreLink href="/products" className={link}>
              Products
            </ActiveStoreLink>
            <ActiveStoreLink href="/categories" className={link}>
              Categories
            </ActiveStoreLink>
          </nav>

          <div className="ml-auto flex items-center gap-4">
            <SearchBar className="order-last w-full basis-full sm:order-none sm:w-56 sm:basis-auto" />
            <ThemeToggle />
            <nav className="flex items-center gap-4" aria-label="Account">
              {user ? (
                <>
                  {user.role === "ADMIN" && (
                    <Link href="/admin" className={link}>
                      Admin
                    </Link>
                  )}
                  <Link href="/cart" className={`${link} relative`}>
                    Cart
                    {cartCount > 0 && (
                      <span className="ml-1 inline-flex min-w-4 items-center justify-center rounded-full bg-steel-700 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white dark:bg-steel-400 dark:text-steel-950">
                        {cartCount}
                      </span>
                    )}
                  </Link>
                  <Link href="/account" className={link}>
                    Account
                  </Link>
                </>
              ) : (
                <Link href="/account/login" className={link}>
                  Sign in
                </Link>
              )}
            </nav>
          </div>
        </div>

        <nav
          className="-mx-4 flex items-center gap-5 overflow-x-auto border-t border-zinc-200 px-4 py-2 dark:border-zinc-800"
          aria-label="Categories"
        >
          <ActiveStoreLink
            href="/products"
            className="whitespace-nowrap font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400"
          >
            All
          </ActiveStoreLink>
          {categories.map((category) => (
            <ActiveStoreLink
              key={category.id}
              href={`/categories/${category.slug}`}
              className="whitespace-nowrap text-sm text-zinc-600 transition-colors hover:text-steel-700 dark:text-zinc-400 dark:hover:text-steel-400"
            >
              {category.name}
            </ActiveStoreLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
