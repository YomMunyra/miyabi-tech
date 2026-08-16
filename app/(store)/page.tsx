import type { Metadata } from "next";
import Link from "next/link";
import { listCategoryPreviews } from "@/lib/services/categories";
import { listProducts, listProductsBySlugs } from "@/lib/services/products";
import { isPublicAsset } from "@/lib/image";
import { ProductCard } from "@/components/store/ProductCard";
import { ShowcaseCard } from "@/components/store/ShowcaseCard";
import { EmptyState } from "@/components/store/EmptyState";
import { SectionHeading } from "@/components/store/SectionHeading";
import { buttonGhost, buttonPrimary, eyebrow, num } from "@/components/store/styles";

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

  // Real catalogue index for the hero — figures are derived from the actual
  // data already fetched, never invented.
  const heroIndex = [
    { value: newArrivals.total, label: "products listed" },
    { value: featured.length, label: "precision picks" },
    { value: categories.length, label: "categories" },
  ];

  return (
    <div className="flex-1">
      {/* Opening — editorial/catalog introduction. */}
      <section className="border-b border-zinc-200 bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-14 sm:pb-20 sm:pt-24">
          <p className={eyebrow}>Miyabi Tech · Precision hardware catalog</p>
          <h1 className="mt-6 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-6xl sm:leading-[1.05]">
            Gaming &amp; computer electronics, curated.
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-300 sm:text-lg sm:leading-8">
            Components, peripherals and gear chosen for student budgets — with
            real stock, real prices and real orders.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/products" className={buttonPrimary}>
              Browse products
            </Link>
            <Link href="/categories" className={buttonGhost}>
              Shop by category
            </Link>
          </div>

          <ul className="mt-14 flex flex-wrap gap-x-12 gap-y-4 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            {heroIndex.map((item) => (
              <li key={item.label} className="flex items-baseline gap-2">
                <span className={`${num} font-mono text-2xl font-semibold text-foreground`}>
                  {item.value}
                </span>
                <span className="font-mono text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
                  {item.label}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Precision picks — the merchandising focal point. */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-16 sm:pt-20">
        <SectionHeading label="Featured" title="Precision picks" href="/products" />

        {featured.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((product, index) => (
              <ShowcaseCard key={product.id} product={product} index={index + 1} />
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

      {/* Shop by category — image-backed discovery cards. */}
      <section className="mx-auto w-full max-w-6xl px-4 pt-16">
        <SectionHeading label="Catalog" title="Shop by category" href="/categories" />

        {categories.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {categories.map((category) => {
              const preview = category.previewImageUrl ? isPublicAsset(category.previewImageUrl) : false;
              return (
                <Link
                  key={category.id}
                  href={`/categories/${category.slug}`}
                  className="group overflow-hidden rounded-md border border-zinc-200 bg-white transition-colors duration-200 hover:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-steel-400 dark:focus-visible:outline-steel-400"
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
                    <h3 className="line-clamp-2 font-medium text-foreground">{category.name}</h3>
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

      {/* New arrivals — compact catalog cards, distinct from the picks above. */}
      <section className="mx-auto w-full max-w-6xl px-4 pb-20 pt-16">
        <SectionHeading label="New in" title="New arrivals" href="/products" />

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