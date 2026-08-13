import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

export default function ProductsLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="h-7 w-32 rounded bg-zinc-100 dark:bg-zinc-800" />
      <div className="mt-6 animate-pulse rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="h-9 rounded bg-zinc-100 dark:bg-zinc-800" />
          ))}
        </div>
      </div>
      <div className="mt-8">
        <ProductGridSkeleton count={6} />
      </div>
    </div>
  );
}
