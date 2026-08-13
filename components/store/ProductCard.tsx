import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import type { ProductSummary } from "@/lib/services/products";

// Server-rendered product card used on the listing pages.
//
// The seed records image URLs, but the files are created later (Phase 9
// uploads); when the file is missing we render a styled placeholder instead of
// a broken image.
export function ProductCard({ product }: { product: ProductSummary }) {
  const primary = product.images[0];
  const hasImage = primary ? isPublicAsset(primary.url) : false;

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group block overflow-hidden rounded-lg border border-zinc-200 bg-white transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
    >
      {hasImage && primary ? (
        // eslint-disable-next-line @next/next/no-img-element -- plain <img> for dynamic product files that may not exist yet
        <img
          src={primary.url}
          alt={primary.alt ?? product.name}
          className="aspect-square w-full object-cover"
        />
      ) : (
        <div className="flex aspect-square w-full items-center justify-center bg-zinc-100 text-5xl font-semibold text-zinc-300 dark:bg-zinc-800 dark:text-zinc-700">
          {product.name.charAt(0).toUpperCase()}
        </div>
      )}

      <div className="p-4">
        <p className="text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
          {product.category.name}
        </p>
        <h2 className="mt-1 line-clamp-2 font-medium text-foreground">{product.name}</h2>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-semibold text-foreground">{formatPrice(product.price)}</span>
          <span
            className={`text-xs ${
              product.stock > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
            }`}
          >
            {product.stock > 0 ? "In stock" : "Out of stock"}
          </span>
        </div>
      </div>
    </Link>
  );
}
