import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getCategoryBySlug } from "@/lib/services/categories";
import { listProducts } from "@/lib/services/products";
import { ProductCard } from "@/components/store/ProductCard";
import { EmptyState } from "@/components/store/EmptyState";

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
      <nav className="text-sm text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/categories" className="underline">
          Categories
        </Link>
        {" / "}
        {category.name}
      </nav>

      <h1 className="mt-4 text-2xl font-semibold text-foreground">{category.name}</h1>
      {category.description && (
        <p className="mt-2 max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">{category.description}</p>
      )}
      <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
        {total} product{total === 1 ? "" : "s"}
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
