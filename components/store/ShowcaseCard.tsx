import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import type { ProductSummary } from "@/lib/services/products";
import { StockLabel } from "./StockLabel";
import { cardImageRule, cardLink, cardMonogram, num, productCategory } from "./styles";

// Merchandising card for the home-page "Precision picks" showcase — the visual
// focal point of the storefront. Uses the primary product image (checked with
// isPublicAsset, Server Components only) so a missing file still renders a
// styled monogram instead of a broken image. The optional `index` renders a
// small mono catalogue numeral; the "Featured" tag and the description snippet
// make it read as a curated pick rather than a plain catalog card.

export function ShowcaseCard({ product, index }: { product: ProductSummary; index?: number }) {
  const primary = product.images[0];
  const hasImage = primary ? isPublicAsset(primary.url) : false;

  return (
    <Link href={`/products/${product.slug}`} className={cardLink}>
      <div className={`relative w-full overflow-hidden ${cardImageRule}`}>
        {hasImage && primary ? (
          // eslint-disable-next-line @next/next/no-img-element -- dynamic product files that may not exist yet
          <img
            src={primary.url}
            alt={primary.alt ?? product.name}
            className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className={`${cardMonogram} text-6xl`}>
            {product.name.charAt(0).toUpperCase()}
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-sm bg-steel-700 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-white dark:bg-steel-400 dark:text-steel-950">
          Featured
        </span>
        {index !== undefined && (
          <span className="absolute right-3 top-3 rounded-sm border border-zinc-200 bg-white/90 px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/90 dark:text-zinc-400">
            {String(index).padStart(2, "0")}
          </span>
        )}
      </div>

      <div className="p-5">
        <p className={productCategory}>{product.category.name}</p>
        <h2 className="mt-1.5 line-clamp-2 text-base font-medium leading-snug text-foreground">
          {product.name}
        </h2>
        {product.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {product.description}
          </p>
        )}
        <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800">
          <span className={`${num} font-mono text-lg font-semibold text-foreground`}>
            {formatPrice(product.price)}
          </span>
          <StockLabel stock={product.stock} />
        </div>
      </div>
    </Link>
  );
}