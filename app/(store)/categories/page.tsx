import type { Metadata } from "next";
import Link from "next/link";
import { listCategories } from "@/lib/services/categories";
import { EmptyState } from "@/components/store/EmptyState";

export const metadata: Metadata = {
  title: "Categories — Miyabi Tech",
};

export default async function CategoriesPage() {
  const categories = await listCategories();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
        Catalog
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Categories</h1>

      {categories.length > 0 ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/categories/${category.slug}`}
              className="block rounded-md border border-zinc-200 bg-white p-5 transition-colors hover:border-steel-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-steel-400"
            >
              <h2 className="font-medium text-foreground">{category.name}</h2>
              {category.description && (
                <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{category.description}</p>
              )}
              <p className="mt-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                {category.productCount} item{category.productCount === 1 ? "" : "s"}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState title="No categories yet" message="The catalog is being set up — check back soon." />
      )}
    </div>
  );
}
