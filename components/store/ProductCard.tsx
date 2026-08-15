import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import { stockStatus } from "@/lib/storefront";
import type { ProductSummary } from "@/lib/services/products";

// Server-rendered product card used on the listing pages.
//
// The seed records image URLs, but the files are created later (Phase 9
// uploads); when the file is missing we render a styled placeholder instead of
// a broken image. Stock is displayed as in / low / out via the shared
// stockStatus helper.

function StockBadge({ stock }: { stock: number }) {
  const status = stockStatus(stock);
  if (status === "out") {
    return <span className="font-mono text-xs text-red-600 dark:text-red-400">Out of stock</span>;
  }
  if (status === "low") {
    return <span className="font-mono text-xs text-amber-600 dark:text-amber-400">Only {stock} left</span>;
  }
  return <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">In stock</span>;
}

export function ProductCard({ product }: { product: ProductSummary }) {
  const primary = product.images[0];
  const hasImage = primary ? isPublicAsset(primary.url) : false;
  const status = stockStatus(product.stock);

  return (
    <Link
      href={`/products/${product.slug}`}
      className="group relative block overflow-hidden rounded-md border border-zinc-200 bg-white transition-colors hover:border-steel-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-steel-400"
    >
      <div className={`relative w-full overflow-hidden border-b border-zinc-100 dark:border-zinc-800 ${status === "out" ? "opacity-60" : ""}`}>
        {hasImage && primary ? (
          // eslint-disable-next-line @next/next/no-img-element -- plain <img> for dynamic product files that may not exist yet
          <img
            src={primary.url}
            alt={primary.alt ?? product.name}
            className="aspect-[4/3] w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[4/3] w-full items-center justify-center bg-steel-50 font-mono text-5xl font-bold text-steel-300 dark:bg-zinc-900 dark:text-zinc-700">
            {product.name.charAt(0).toUpperCase()}
          </div>
        )}
        {status === "out" && (
          <span className="absolute left-3 top-3 rounded-sm bg-zinc-900/80 px-2 py-1 font-mono text-xs text-white dark:bg-black/80">
            OUT
          </span>
        )}
      </div>

      <div className="p-4">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">
          {product.category.name}
        </p>
        <h2 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-foreground">{product.name}</h2>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-mono text-base font-semibold text-foreground">{formatPrice(product.price)}</span>
          <StockBadge stock={product.stock} />
        </div>
      </div>
    </Link>
  );
}
