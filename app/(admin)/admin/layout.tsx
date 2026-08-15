import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { LogoutButton } from "@/components/auth/logout-button";
import { AdminNavLink } from "@/components/admin/AdminNavLink";

// Admin operations shell: a restrained operations console rather than a
// storefront header. On large screens a sticky dark rail holds the identity
// block, the section nav and the operator footer; below large screens it
// collapses to a brand row plus a horizontally scrollable nav strip. The
// active section is marked with the steel accent and aria-current (see
// AdminNavLink). Route group access is gated by proxy.ts and every page also
// re-checks with requireAdmin(); the layout re-checks too so the rail can
// render the signed-in operator.

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/customers", label: "Customers" },
];

const backToStore =
  "inline-flex items-center whitespace-nowrap font-mono text-sm text-zinc-400 transition-colors hover:text-steel-300 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-400 dark:text-zinc-400 dark:hover:text-steel-300 lg:mt-2 lg:border-t lg:border-steel-900/30 lg:pt-3";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();

  return (
    <div className="flex min-h-full flex-col lg:flex-row">
      <aside className="border-b border-steel-900/30 bg-zinc-950 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:overflow-y-auto lg:border-b-0 lg:border-r dark:bg-black">
        <div className="h-0.5 w-full bg-steel-700 dark:bg-steel-400" />

        <div className="flex items-center justify-between gap-4 px-4 pt-4 lg:block lg:px-5 lg:pt-5">
          <Link
            href="/admin"
            className="min-w-0 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-400"
          >
            <span className="block truncate font-mono text-sm font-bold uppercase tracking-widest text-zinc-50">
              Miyabi Tech
            </span>
            <span className="mt-0.5 block truncate font-mono text-[10px] font-medium uppercase tracking-[0.3em] text-steel-400">
              Operations
            </span>
          </Link>
          <div className="lg:hidden">
            <LogoutButton />
          </div>
        </div>

        <nav
          aria-label="Operations"
          className="flex items-center gap-1 overflow-x-auto px-4 pb-4 pt-3 lg:flex-1 lg:flex-col lg:items-stretch lg:overflow-visible lg:pb-0 lg:pt-4"
        >
          {NAV_ITEMS.map((item) => (
            <AdminNavLink key={item.href} href={item.href} label={item.label} />
          ))}
          <Link href="/" className={backToStore}>
            ← Back to store
          </Link>
        </nav>

        <div className="hidden border-t border-steel-900/30 px-5 pb-5 pt-4 lg:block">
          <p className="truncate font-mono text-xs font-medium text-zinc-300">{user.name}</p>
          <p className="mt-0.5 truncate font-mono text-xs text-zinc-500">{user.email}</p>
          <div className="mt-3">
            <LogoutButton />
          </div>
        </div>
      </aside>
      <main id="main-content" className="flex flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}