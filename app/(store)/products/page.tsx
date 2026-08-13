import type { Metadata } from "next";
import Link from "next/link";
import { listCategories } from "@/lib/services/categories";
import { listProducts, parseProductQuery } from "@/lib/services/products";
import type { ProductQuery } from "@/lib/validation/catalog";
import { ProductCard } from "@/components/store/ProductCard";
import { Pagination } from "@/components/store/Pagination";
import { EmptyState } from "@/components/store/EmptyState";

export const metadata: Metadata = {
  title: "Products — Miyabi Tech",
};

const input =
  "rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:focus-visible:outline-zinc-300";
const button =
  "rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-500 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:focus-visible:outline-zinc-300";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function buildPageHref(params: ProductQuery, page: number): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  if (params.minPrice !== undefined) search.set("minPrice", String(params.minPrice));
  if (params.maxPrice !== undefined) search.set("maxPrice", String(params.maxPrice));
  if (params.inStock) search.set("inStock", "true");
  if (params.sort !== "newest") search.set("sort", params.sort);
  if (page > 1) search.set("page", String(page));
  const qs = search.toString();
  return `/products${qs ? `?${qs}` : ""}`;
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const params = parseProductQuery({
    q: first(raw.q),
    category: first(raw.category),
    minPrice: first(raw.minPrice),
    maxPrice: first(raw.maxPrice),
    inStock: first(raw.inStock),
    sort: first(raw.sort),
    page: first(raw.page),
    perPage: first(raw.perPage),
  });

  const [categories, { items, total, page, totalPages }] = await Promise.all([
    listCategories(),
    listProducts(params),
  ]);

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-semibold text-foreground">Products</h1>

      <form method="get" action="/products" className="mt-6 flex flex-wrap items-end gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label className="flex min-w-40 flex-1 flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Search</span>
          <input type="search" name="q" defaultValue={params.q ?? ""} placeholder="Name or description…" className={input} />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Category</span>
          <select name="category" defaultValue={params.category ?? ""} className={input}>
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.id} value={category.slug}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Min price</span>
          <input type="number" name="minPrice" min="0" step="0.01" defaultValue={params.minPrice ?? ""} placeholder="0.00" className={`${input} w-28`} />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Max price</span>
          <input type="number" name="maxPrice" min="0" step="0.01" defaultValue={params.maxPrice ?? ""} placeholder="—" className={`${input} w-28`} />
        </label>

        <label className="flex flex-col gap-1">
          <span className="text-xs font-medium uppercase tracking-wide text-zinc-500">Sort</span>
          <select name="sort" defaultValue={params.sort} className={input}>
            <option value="newest">Newest</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>

        <label className="flex h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="inStock" value="true" defaultChecked={params.inStock} className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700" />
          In stock only
        </label>

        <div className="flex items-center gap-2">
          <button type="submit" className={button}>
            Apply
          </button>
          <Link href="/products" className="text-sm text-zinc-500 underline dark:text-zinc-400">
            Clear
          </Link>
        </div>
      </form>

      <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
        {total} product{total === 1 ? "" : "s"}
        {params.category ? " in this category" : ""}
        {params.q ? ` matching “${params.q}”` : ""}.
      </p>

      {items.length > 0 ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <EmptyState
            title="No products found"
            message="Try changing or clearing your search and filters."
            actionHref="/products"
            actionLabel="Clear filters"
          />
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} buildHref={(p) => buildPageHref(params, p)} />
    </div>
  );
}
