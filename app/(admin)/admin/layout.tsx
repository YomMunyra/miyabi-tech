import Link from "next/link";

// Admin shell: simple nav shared by every /admin page. Route group access is
// gated by proxy.ts and every page re-checks with requireAdmin().
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const link =
    "whitespace-nowrap text-sm text-zinc-600 transition-colors hover:text-zinc-900 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-500 dark:text-zinc-400 dark:hover:text-zinc-100 dark:focus-visible:outline-zinc-300";

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <nav
          className="mx-auto flex w-full max-w-6xl items-center gap-6 overflow-x-auto px-4 py-3"
          aria-label="Admin navigation"
        >
          <Link href="/admin" className="text-sm font-semibold text-foreground whitespace-nowrap">
            Miyabi Admin
          </Link>
          <Link href="/admin/products" className={link}>
            Products
          </Link>
          <Link href="/admin/categories" className={link}>
            Categories
          </Link>
          <Link href="/admin/inventory" className={link}>
            Inventory
          </Link>
          <Link href="/admin/orders" className={link}>
            Orders
          </Link>
          <Link href="/admin/customers" className={link}>
            Customers
          </Link>
          <Link href="/" className={`${link} ml-auto`}>
            Back to store
          </Link>
        </nav>
      </header>
      <main id="main-content" className="flex flex-1 flex-col">
        {children}
      </main>
    </div>
  );
}
