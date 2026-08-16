import type { Metadata } from "next";
import Link from "next/link";
import { listCategoryPreviews } from "@/lib/services/categories";
import { isPublicAsset } from "@/lib/image";
import { EmptyState } from "@/components/store/EmptyState";
import { eyebrow, num } from "@/components/store/styles";

export const metadata: Metadata = {
  title: "Categories — Miyabi Tech",
};

// Categories index — an editorial catalog row per category: a mono index
// number, the category name as a steel eyebrow, its description, a tabular
// product count and a compact 4:3 preview. The preview is the primary image of
// the category's first active product; when the file is missing (or the
// category has no product) a styled monogram fallback renders instead of a
// broken image. Product counts keep the same semantics as listCategories.
export default async function CategoriesPage() {
  const categories = await listCategoryPreviews();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className={eyebrow}>Catalog</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Browse categories</h1>
        <p className={`${num} mt-2 font-mono text-sm text-zinc-500 dark:text-zinc-400`}>
          {categories.length} categor{categories.length === 1 ? "y" : "ies"}
        </p>
      </div>

      {categories.length > 0 ? (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {categories.map((category, index) => {
            const preview = category.previewImageUrl ? isPublicAsset(category.previewImageUrl) : false;
            const number = String(index + 1).padStart(2, "0");
            return (
              <li key={category.id}>
                <Link
                  href={`/categories/${category.slug}`}
                  className="group flex flex-col gap-4 py-6 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-steel-600 sm:flex-row sm:items-center sm:gap-6 dark:focus-visible:outline-steel-400"
                >
                  <div className="relative aspect-[4/3] w-32 shrink-0 overflow-hidden rounded-md border border-zinc-200 bg-steel-50 transition-colors group-hover:border-steel-600 sm:w-52 dark:border-zinc-800 dark:bg-zinc-900 dark:group-hover:border-steel-400">
                    {preview && category.previewImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- dynamic product files that may not exist yet
                      <img
                        src={category.previewImageUrl}
                        alt={category.previewImageAlt ?? category.name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-steel-50 font-mono text-2xl font-bold text-steel-300 dark:bg-zinc-900 dark:text-zinc-700">
                        {category.name.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <p className="flex items-baseline gap-3 font-mono">
                      <span className={`${num} text-xs text-zinc-400 dark:text-zinc-500`}>{number}</span>
                      <span className="font-medium uppercase tracking-wide text-steel-700 transition-colors group-hover:text-steel-800 dark:text-steel-400 dark:group-hover:text-steel-300">
                        {category.name}
                      </span>
                    </p>
                    {category.description && (
                      <p className="line-clamp-2 max-w-prose text-sm text-zinc-600 dark:text-zinc-400">
                        {category.description}
                      </p>
                    )}
                    <p className={`${num} mt-1 font-mono text-sm text-zinc-500 dark:text-zinc-400`}>
                      {category.productCount} product{category.productCount === 1 ? "" : "s"}
                    </p>
                  </div>

                  <span className="hidden shrink-0 items-center gap-2 font-mono text-sm text-steel-700 underline underline-offset-4 decoration-zinc-300 transition-colors group-hover:decoration-steel-600 sm:inline-flex dark:text-steel-400 dark:decoration-zinc-700 dark:group-hover:decoration-steel-400">
                    Browse category →
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="mt-6">
          <EmptyState title="No categories yet" message="The catalog is being set up — check back soon." />
        </div>
      )}
    </div>
  );
}