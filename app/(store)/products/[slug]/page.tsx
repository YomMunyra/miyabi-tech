import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductBySlug } from "@/lib/services/products";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import { stockStatus } from "@/lib/storefront";
import { AddToCartButton } from "@/components/store/AddToCartButton";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found — Miyabi Tech" };
  return { title: `${product.name} — Miyabi Tech`, description: product.description ?? undefined };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || !product.isActive) notFound();

  const primary = product.images.find((image) => image.isPrimary) ?? product.images[0];
  const hasImage = primary ? isPublicAsset(primary.url) : false;

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <nav className="font-mono text-sm text-zinc-500 dark:text-zinc-400" aria-label="Breadcrumb">
        <Link href="/" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Home
        </Link>
        {" / "}
        <Link href="/products" className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          Products
        </Link>
        {" / "}
        <Link href={`/categories/${product.category.slug}`} className="underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          {product.category.name}
        </Link>
      </nav>

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        {hasImage && primary ? (
          // eslint-disable-next-line @next/next/no-img-element -- plain <img> for dynamic product files that may not exist yet
          <img src={primary.url} alt={primary.alt ?? product.name} className="aspect-[4/3] w-full rounded-md border border-zinc-200 object-cover dark:border-zinc-800" />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center rounded-md border border-zinc-200 bg-steel-50 font-mono text-7xl font-bold text-steel-200 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-700">
            {product.name.charAt(0).toUpperCase()}
          </div>
        )}

        <div>
          <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
            {product.category.name}
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{product.name}</h1>
          <p className="mt-4 font-mono text-2xl font-semibold text-foreground">{formatPrice(product.price)}</p>

          <p
            className={`mt-2 font-mono text-sm font-medium ${
              stockStatus(product.stock) === "out"
                ? "text-red-600 dark:text-red-400"
                : stockStatus(product.stock) === "low"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {stockStatus(product.stock) === "out"
              ? "OUT OF STOCK"
              : stockStatus(product.stock) === "low"
                ? `LOW — only ${product.stock} left`
                : `IN STOCK (${product.stock} available)`}
          </p>

          {product.description && (
            <p className="mt-6 whitespace-pre-line text-sm leading-6 text-zinc-600 dark:text-zinc-400">
              {product.description}
            </p>
          )}

          <AddToCartButton productId={product.id} stock={product.stock} />

          <dl className="mt-8 grid max-w-sm grid-cols-1 gap-2 rounded-md border border-zinc-200 p-4 font-mono text-sm dark:border-zinc-800">
            <div className="flex justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <dt className="text-zinc-500 dark:text-zinc-400">REF</dt>
              <dd className="font-medium text-foreground">{product.sku}</dd>
            </div>
            <div className="flex justify-between pt-1">
              <dt className="text-zinc-500 dark:text-zinc-400">CATEGORY</dt>
              <dd className="font-medium text-foreground">{product.category.name}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
