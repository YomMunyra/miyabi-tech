import Link from "next/link";
import { formatPrice } from "@/lib/format";
import { isPublicAsset } from "@/lib/image";
import { stockStatus } from "@/lib/storefront";
import type { ProductSummary } from "@/lib/services/products";
import { StockLabel } from "./StockLabel";
import { cardImageRule, cardLink, cardMonogram, num, productCategory } from "./styles";

// Server-rendered product card used on the listing pages and the home-page
// "New arrivals" section — the shared product-card vocabulary of the
// storefront. Shares the exact frame, image well (4:3), category eyebrow and
// stock label with ShowcaseCard so every card reads consistently.

function OutBadge() {
  return (
    <span className="absolute left-3 top-3 rounded-sm bg-zinc-900/80 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wide text-white dark:bg-black/80">
      Out
    </span>
  );
}

export function ProductCard({ product }: { product: ProductSummary }) {
  const primary = product.images[0];
  const hasImage = primary ? isPublicAsset(primary.url) : false;
  const status = stockStatus(product.stock);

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
          <div className={`${cardMonogram} text-5xl`}>
            {product.name.charAt(0).toUpperCase()}
          </div>
        )}
        {status === "out" && <OutBadge />}
      </div>

      <div className="p-4">
        <p className={productCategory}>{product.category.name}</p>
        <h2 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {product.name}
        </h2>
        <div className="mt-2 flex items-baseline justify-between gap-3">
          <span className={`${num} font-mono text-base font-semibold text-foreground`}>
            {formatPrice(product.price)}
          </span>
          <StockLabel stock={product.stock} />
        </div>
      </div>
    </Link>
  );
}