import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listLowStockProducts } from "@/lib/services/inventory";
import { LogoutButton } from "@/components/auth/logout-button";

export const metadata: Metadata = {
  title: "Admin — Miyabi Tech",
};

export default async function AdminPage() {
  // Server-side authorization. The proxy gates /admin, but this page re-checks
  // the session AND the role from the database — hiding the nav link is not
  // enough, and middleware alone is never trusted.
  let user;
  try {
    user = await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const lowStock = await listLowStockProducts();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-16">
      <h1 className="text-2xl font-semibold text-foreground">Admin area</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Signed in as {user.name} ({user.email}) with role {user.role}.
      </p>

      <div className="mt-6 grid max-w-3xl grid-cols-1 gap-4 sm:grid-cols-3">
        <Link
          href="/admin/products"
          className="rounded-lg border border-zinc-200 p-4 transition-shadow hover:shadow-md dark:border-zinc-800"
        >
          <h2 className="font-medium text-foreground">Products</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Create, edit and delete products.</p>
        </Link>
        <Link
          href="/admin/categories"
          className="rounded-lg border border-zinc-200 p-4 transition-shadow hover:shadow-md dark:border-zinc-800"
        >
          <h2 className="font-medium text-foreground">Categories</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Manage the product catalog categories.</p>
        </Link>
        <Link
          href="/admin/inventory"
          className="rounded-lg border border-zinc-200 p-4 transition-shadow hover:shadow-md dark:border-zinc-800"
        >
          <h2 className="font-medium text-foreground">Inventory</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Adjust stock with a full audit trail.</p>
        </Link>
      </div>

      {lowStock.length > 0 && (
        <section className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-4 dark:border-amber-900/50 dark:bg-amber-900/20">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
            Needs restocking ({lowStock.length})
          </h2>
          <ul className="mt-2 flex flex-col gap-1">
            {lowStock.map((product) => (
              <li key={product.id} className="flex flex-wrap items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
                <span className="font-medium">{product.name}</span>
                <span className="text-amber-700 dark:text-amber-300">
                  {product.stock === 0 ? "out of stock" : `${product.stock} left`}
                </span>
                <Link href={`/admin/inventory/${product.id}`} className="underline">
                  History
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-8">
        <LogoutButton />
      </div>
    </main>
  );
}
