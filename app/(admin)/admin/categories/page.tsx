import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listCategories } from "@/lib/services/categories";
import { CategoryManager } from "@/components/admin/CategoryManager";

export const metadata: Metadata = {
  title: "Categories — Admin",
};

export default async function AdminCategoriesPage() {
  // Server-side authorization (defense in depth — the proxy already gates
  // /admin, but the page re-checks the session + role from the database).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const categories = await listCategories();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Catalog</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Categories</h1>
      </div>
      <CategoryManager categories={categories} />
    </div>
  );
}
