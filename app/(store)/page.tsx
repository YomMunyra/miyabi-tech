import type { Metadata } from "next";
import Link from "next/link";
import { listCategoryPreviews } from "@/lib/services/categories";
import { listProducts, listProductsBySlugs } from "@/lib/services/products";
import { isPublicAsset } from "@/lib/image";
import { ProductCard } from "@/components/store/ProductCard";
import { ShowcaseCard } from "@/components/store/ShowcaseCard";
import { EmptyState } from "@/components/store/EmptyState";

export const metadata: Metadata = {
  title: "Miyabi Tech — Gaming & Computer Electronics",
  description:
    "Curated gaming and computer electronics for students and enthusiasts. Browse GPUs, storage, peripherals and more.",
};

// Curated slugs for the home-page showcase. Missing or inactive products are
// skipped by listProductsBySlugs, so editing the catalog never breaks the page.
const FEATURED_SLUGS = [
  "nvidia-rtx-5080-16gb",
  "wooting-60he",
  "asus-rog-swift-oled-32-4k-240",
  "amd-ryzen-7-9800x3d",
  "logitech-g-pro-x-superlight-2",
  "corsair-vengeance-32gb-ddr5-6000",
];

export default async function HomePage() {
  const [featured, categories, newArrivals] = await Promise.all([
    listProductsBySlugs(FEATURED_SLUGS),
    listCategoryPreviews(),
    listProducts({ perPage: 8 }),
  ]);

  return (
    <div className="flex-1">
      <section className="border-b border-steel-200 bg-steel-50 text-zinc-900 dark:border-steel-800 dark:bg-zinc-950 dark:text-zinc-50">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-20">
          <p className="font-mono text-xs font-medium uppercase tracking-widest text-steel-700 dark:text-steel-400">
            Miyabi Tech
          </p>
          <h1 className="mt-4 max-w-2xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">
            Gaming & computer electronics, curated.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-600 sm:text-base dark:text-zinc-300">
            Components, peripherals and gear chosen for student budgets — with
            real stock, real prices and real orders.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/products"
              className="rounded-md bg-steel-400 px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-steel-950 transition-colors hover:bg-steel-300"
            >
              Browse products
            </Link>
            <Link
              href="/categories"
              className="rounded-md border border-zinc-300 px-5 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:border-steel-600 hover:text-steel-600 dark:border-zinc-700 dark:text-zinc-100 dark:hover:border-steel-400 dark:hover:text-steel-400"
            >
              Shop by category
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
              Featured
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">Precision picks</h2>
          </div>
          <Link href="/products" className="font-mono text-sm text-steel-700 underline underline-offset-4 dark:text-steel-400">
            View all
          </Link>
        </div>

        {featured.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((product) => (
              <ShowcaseCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState
              title="No featured products yet"
              message="Featured picks will appear here once the catalog is seeded."
            />
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-12">
        <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
              Catalog
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">Shop by category</h2>
          </div>
          <Link href="/categories" className="font-mono text-sm text-steel-700 underline underline-offset-4 dark:text-steel-400">
            View all
          </Link>
        </div>

        {categories.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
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
                    <h3 className="font-medium text-foreground">{category.name}</h3>
                    <p className="mt-1 font-mono text-xs text-zinc-500 dark:text-zinc-400">
                      {category.productCount} item{category.productCount === 1 ? "" : "s"}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState title="No categories yet" message="Check back soon — the catalog is being set up." />
          </div>
        )}
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-16">
        <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
          <div>
            <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
              Stock
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">New arrivals</h2>
          </div>
          <Link href="/products" className="font-mono text-sm text-steel-700 underline underline-offset-4 dark:text-steel-400">
            View all
          </Link>
        </div>

        {newArrivals.items.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {newArrivals.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="mt-6">
            <EmptyState
              title="No products yet"
              message="Products will appear here as soon as the catalog is seeded."
            />
          </div>
        )}
      </section>
    </div>
  );
}
