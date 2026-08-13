import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

export default function StoreLoading() {
  return (
    <div className="flex-1">
      <div className="animate-pulse bg-zinc-950 dark:bg-black">
        <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:py-24">
          <div className="h-3 w-24 rounded bg-zinc-800" />
          <div className="mt-4 h-10 w-3/4 max-w-xl rounded bg-zinc-800" />
          <div className="mt-4 h-4 w-1/2 max-w-md rounded bg-zinc-800" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-6xl px-4 py-12">
        <div className="h-6 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
        <ProductGridSkeleton count={8} columns="grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5" />
      </div>
      <div className="mx-auto w-full max-w-6xl px-4 pb-16">
        <div className="h-6 w-32 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="mt-6">
          <ProductGridSkeleton count={8} />
        </div>
      </div>
    </div>
  );
}
