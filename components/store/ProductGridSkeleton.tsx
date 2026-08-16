// Skeleton placeholder for product-card grids, shown by loading.tsx files
// while a storefront segment streams in. `gap` can be tuned by the caller so
// the skeleton matches the grid spacing of the page it previews.

export function ProductGridSkeleton({
  count = 6,
  columns = "sm:grid-cols-2 lg:grid-cols-4",
  gap = "gap-5",
}: {
  count?: number;
  columns?: string;
  gap?: string;
}) {
  return (
    <div className={`grid ${gap} ${columns}`}>
      {Array.from({ length: count }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800"
        >
          <div className="aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-800" />
          <div className="space-y-2 p-4">
            <div className="h-3 w-1/3 rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-4 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-4 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        </div>
      ))}
    </div>
  );
}