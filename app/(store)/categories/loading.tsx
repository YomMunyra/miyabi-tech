import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

export default function CategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="h-7 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
      <div className="mt-6">
        <ProductGridSkeleton count={6} columns="sm:grid-cols-2 lg:grid-cols-3" />
      </div>
    </div>
  );
}
