import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

// Products listing streams in as: page header, filter strip, then the card
// grid. Mirror that composition so navigation doesn't jump between a spinner
// and the final layout — the grid skeleton matches the listing's denser gap.

const bar = "animate-pulse rounded bg-zinc-100 dark:bg-zinc-800";

export default function ProductsLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <div className={`${bar} h-3 w-24`} />
        <div className={`${bar} mt-2 h-7 w-40`} />
      </div>
      <div className="mt-6 h-20 animate-pulse rounded-md border border-zinc-200 bg-zinc-100 dark:border-zinc-800" />
      <div className="mt-8">
        <ProductGridSkeleton count={12} gap="gap-4" />
      </div>
    </div>
  );
}