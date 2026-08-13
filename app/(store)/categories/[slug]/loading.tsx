import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

export default function CategoryDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="h-4 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
      <div className="mt-4 h-7 w-56 rounded bg-zinc-100 dark:bg-zinc-800" />
      <div className="mt-8">
        <ProductGridSkeleton count={6} />
      </div>
    </div>
  );
}
