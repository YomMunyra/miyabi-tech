import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

// Categories index uses a 2/3-column card grid — match it with a skeleton so
// navigation streams in at the same shape it resolves to.
export default function CategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <ProductGridSkeleton count={6} columns="sm:grid-cols-2 lg:grid-cols-3" />
    </div>
  );
}
