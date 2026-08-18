import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getCategoryBySlug } from "@/lib/services/categories";
import { listProducts } from "@/lib/services/products";
import { ProductCard } from "@/components/store/ProductCard";
import { EmptyState } from "@/components/store/EmptyState";
import { eyebrow } from "@/components/store/styles";

const crumbLink =
  "text-zinc-500 underline underline-offset-4 transition-colors hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:text-zinc-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";
const crumbSep = "text-zinc-300 dark:text-zinc-700";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) return { title: "Category not found — Miyabi Tech" };
  return { title: `${category.name} — Miyabi Tech` };
}

export default async function CategoryDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = await getCategoryBySlug(slug);
  if (!category) notFound();

  const { items, total } = await listProducts({ category: category.slug, perPage: 48 });

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <nav className="font-mono text-sm" aria-label="Breadcrumb">
        <Link href="/categories" className={crumbLink}>
          Categories
        </Link>
        <span className={crumbSep}>{" / "}</span>
        <span aria-current="page" className="text-zinc-500 dark:text-zinc-400">{category.name}</span>
      </nav>

      <p className={`${eyebrow} mt-6`}>Catalog</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{category.name}</h1>
      {category.description && (
        <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{category.description}</p>
      )}
      <p className="mt-4 font-mono text-sm text-zinc-500 dark:text-zinc-400">
        {total} item{total === 1 ? "" : "s"}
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
            title="No products in this category yet"
            message="New products will appear here as soon as they are added."
            actionHref="/products"
            actionLabel="Browse all products"
          />
        </div>
      )}
    </div>
  );
}
