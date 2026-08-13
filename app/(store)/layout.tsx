import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";

// Minimal storefront shell (nav + content). Full storefront polish is Phase 5;
// this keeps the Phase 4 catalog pages reachable and adds the Account/Admin
// entry points that already exist.
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  const link = "text-sm text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100";

  return (
    <div className="flex min-h-full flex-col">
      <header className="border-b border-zinc-200 dark:border-zinc-800">
        <nav className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/" className="text-sm font-semibold text-foreground">
              Miyabi Tech
            </Link>
            <Link href="/products" className={link}>
              Products
            </Link>
            <Link href="/categories" className={link}>
              Categories
            </Link>
          </div>
          <div className="flex items-center gap-4">
            {user ? (
              <>
                {user.role === "ADMIN" && (
                  <Link href="/admin" className={link}>
                    Admin
                  </Link>
                )}
                <Link href="/account" className={link}>
                  Account
                </Link>
              </>
            ) : (
              <Link href="/account/login" className={link}>
                Sign in
              </Link>
            )}
          </div>
        </nav>
      </header>
      <main className="flex flex-1 flex-col">{children}</main>
    </div>
  );
}
