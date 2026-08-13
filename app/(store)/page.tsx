import type { Metadata } from "next";
import Link from "next/link";
import { listCategories } from "@/lib/services/categories";
import { listProducts } from "@/lib/services/products";
import { ProductCard } from "@/components/store/ProductCard";
import { EmptyState } from "@/components/store/EmptyState";

export const metadata: Metadata = {
  title: "Miyabi Tech — Gaming & Computer Electronics",
  description:
    "Curated gaming and computer electronics for students and enthusiasts. Browse GPUs, storage, peripherals and more.",
};

export default async function HomePage() {
  const [featured, categories] = await Promise.all([
    listProducts({ perPage: 8 }),
    listCategories(),
  ]);

  return (
    <div className="flex-1">
      <section className="bg-zinc-950 text-zinc-50 dark:bg-black">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-24">
          <p className="text-xs font-medium uppercase tracking-widest text-zinc-400">
            Miyabi Tech
          </p>
          <h1 className="mt-3 max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
            Gaming & computer electronics, curated.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-zinc-300 sm:text-base">
            Components, peripherals and gear chosen for student budgets — with
            real stock, real prices and real orders.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/products"
              className="rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-200"
            >
              Browse products
            </Link>
            <Link
              href="/categories"
              className="rounded-md border border-zinc-700 px-5 py-2.5 text-sm font-semibold text-zinc-100 transition-colors hover:bg-zinc-800"
            >
              Shop by category
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold text-foreground">Shop by category</h2>
          <Link href="/categories" className="text-sm text-zinc-500 underline dark:text-zinc-400">
            View all
          </Link>
        </div>

        {categories.length > 0 ? (
          <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
            {categories.map((category) => (
              <Link
                key={category.id}
                href={`/categories/${category.slug}`}
                className="rounded-lg border border-zinc-200 bg-white p-5 transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-md bg-zinc-100 text-lg font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  {category.name.charAt(0).toUpperCase()}
                </span>
                <h3 className="mt-3 font-medium text-foreground">{category.name}</h3>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {category.productCount} product{category.productCount === 1 ? "" : "s"}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState title="No categories yet" message="Check back soon — the catalog is being set up." />
        )}
      </section>

      <section className="mx-auto w-full max-w-6xl px-4 pb-16">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-xl font-semibold text-foreground">New arrivals</h2>
          <Link href="/products" className="text-sm text-zinc-500 underline dark:text-zinc-400">
            View all
          </Link>
        </div>

        {featured.items.length > 0 ? (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.items.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No products yet"
            message="Products will appear here as soon as the catalog is seeded."
          />
        )}
      </section>
    </div>
  );
}
