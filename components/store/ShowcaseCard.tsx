import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import { stockStatus } from "@/lib/storefront";
import type { ProductSummary } from "@/lib/services/products";

// Larger merchandising card for the home-page "Precision picks" showcase.
// Uses the primary product image (checked with isPublicAsset, Server Components
// only) so a missing file still renders a styled monogram instead of a broken
// image, and carries a small "Featured" tag plus a description snippet to read
// as a curated pick rather than a plain catalog card.

export function ShowcaseCard({ product }: { product: ProductSummary }) {
  const primary = product.images[0];
  const hasImage = primary ? isPublicAsset(primary.url) : false;
  const status = stockStatus(product.stock);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group block overflow-hidden rounded-md border border-zinc-200 bg-white transition-colors hover:border-steel-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-steel-400"
    >
      <div className="relative w-full overflow-hidden border-b border-zinc-100 dark:border-zinc-800">
        {hasImage && primary ? (
          // eslint-disable-next-line @next/next/no-img-element -- dynamic product files that may not exist yet
          <img
            src={primary.url}
            alt={primary.alt ?? product.name}
            className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-steel-50 font-mono text-6xl font-bold text-steel-300 dark:bg-zinc-900 dark:text-zinc-700">
            {product.name.charAt(0).toUpperCase()}
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-sm bg-steel-700 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-white dark:bg-steel-400 dark:text-steel-950">
          Featured
        </span>
      </div>

      <div className="p-4">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
          {product.category.name}
        </p>
        <h2 className="mt-1 line-clamp-2 text-base font-medium leading-snug text-foreground">{product.name}</h2>
        {product.description && (
          <p className="mt-1 line-clamp-2 text-sm text-zinc-500 dark:text-zinc-400">{product.description}</p>
        )}
        <div className="mt-3 flex items-center justify-between">
          <span className="font-mono text-base font-semibold text-foreground">{formatPrice(product.price)}</span>
          <span
            className={`font-mono text-xs ${
              status === "out"
                ? "text-red-600 dark:text-red-400"
                : status === "low"
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {status === "out" ? "Out of stock" : status === "low" ? `Only ${product.stock} left` : "In stock"}
          </span>
        </div>
      </div>
    </Link>
  );
}
