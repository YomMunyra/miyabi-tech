import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getProductBySlug, listProducts } from "@/lib/services/products";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import { stockStatus } from "@/lib/storefront";
import { AddToCartButton } from "@/components/store/AddToCartButton";
import { ProductCard } from "@/components/store/ProductCard";
import { ProductGallery } from "@/components/store/ProductGallery";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: "Product not found — Miyabi Tech" };

  const primary = product.images.find((image) => image.isPrimary) ?? product.images[0];
  // Open Graph requires an absolute URL; relative paths without a metadataBase
  // fail the build. Falls back to localhost when no site origin is configured.
  const imageUrl =
    primary && isPublicAsset(primary.url)
      ? new URL(primary.url, process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").toString()
      : undefined;

  return {
    title: `${product.name} — Miyabi Tech`,
    description: product.description ?? undefined,
    ...(imageUrl
      ? {
          openGraph: {
            title: product.name,
            description: product.description ?? undefined,
            images: [{ url: imageUrl, alt: primary.alt ?? product.name }],
          },
        }
      : {}),
  };
}

export default async function ProductDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product || !product.isActive) notFound();

  // Only image rows whose files actually exist are passed to the gallery (the
  // isPublicAsset check is node:fs and must stay server-side).
  const images = product.images.filter((image) => isPublicAsset(image.url));
  const status = stockStatus(product.stock);

  // Related products: same category, newest first, excluding this product.
  const related = (await listProducts({ category: product.category.slug, perPage: 5 })).items
    .filter((candidate) => candidate.id !== product.id)
    .slice(0, 4);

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
        {images.length > 1 ? (
          <ProductGallery images={images} name={product.name} />
        ) : images.length === 1 ? (
          // eslint-disable-next-line @next/next/no-img-element -- plain <img> for dynamic product files that may not exist yet
          <img
            src={images[0].url}
            alt={images[0].alt ?? product.name}
            className="aspect-[4/3] w-full rounded-md border border-zinc-200 object-cover dark:border-zinc-800"
          />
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
            <div className="flex justify-between border-b border-zinc-100 pb-2 dark:border-zinc-800">
              <dt className="text-zinc-500 dark:text-zinc-400">CATEGORY</dt>
              <dd className="font-medium text-foreground">{product.category.name}</dd>
            </div>
            <div className="flex justify-between pt-1">
              <dt className="text-zinc-500 dark:text-zinc-400">AVAILABILITY</dt>
              <dd
                className={`font-medium ${
                  status === "out"
                    ? "text-red-600 dark:text-red-400"
                    : status === "low"
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                {status === "out"
                  ? "Out of stock"
                  : status === "low"
                    ? `Low — ${product.stock} left`
                    : `In stock (${product.stock})`}
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-12 border-t border-zinc-200 pt-8 dark:border-zinc-800">
          <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
            <div>
              <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
                Related
              </p>
              <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
                More in {product.category.name}
              </h2>
            </div>
            <Link
              href={`/categories/${product.category.slug}`}
              className="font-mono text-sm text-steel-700 underline underline-offset-4 dark:text-steel-400"
            >
              View all
            </Link>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
