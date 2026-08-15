import type { Metadata } from "next";
import Link from "next/link";
import { listCategoryPreviews } from "@/lib/services/categories";
import { isPublicAsset } from "@/lib/image";
import { EmptyState } from "@/components/store/EmptyState";

export const metadata: Metadata = {
  title: "Categories — Miyabi Tech",
};

// Categories index — image-backed cards matching the home-page "Shop by
// category" pattern. The preview is the primary image of the category's first
// active product; when the file is missing (or the category has no product) a
// styled monogram fallback renders instead of a broken image. Product counts
// keep the same semantics as listCategories.
export default async function CategoriesPage() {
  const categories = await listCategoryPreviews();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
        Catalog
      </p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Categories</h1>

      {categories.length > 0 ? (
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {categories.map((category) => {
            const preview = category.previewImageUrl ? isPublicAsset(category.previewImageUrl) : false;
            return (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="group overflow-hidden rounded-md border border-zinc-200 bg-white transition-colors hover:border-steel-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-steel-400"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden border-b border-zinc-100 dark:border-zinc-800">
                  {preview && category.previewImageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- dynamic product files that may not exist yet
                    <img
                      src={category.previewImageUrl}
                      alt={category.previewImageAlt ?? category.name}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-steel-50 font-mono text-4xl font-bold text-steel-300 dark:bg-zinc-900 dark:text-zinc-700">
                      {category.name.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <h2 className="font-medium text-foreground">{category.name}</h2>
                  {category.description && (
                    <p className="mt-1 line-clamp-2 text-sm text-zinc-600 dark:text-zinc-400">{category.description}</p>
                  )}
                  <p className="mt-2 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                    {category.productCount} item{category.productCount === 1 ? "" : "s"}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      ) : (
        <EmptyState title="No categories yet" message="The catalog is being set up — check back soon." />
      )}
    </div>
  );
}
