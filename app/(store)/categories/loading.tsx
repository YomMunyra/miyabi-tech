import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

// Categories index uses a 2/3/4-column image-card grid — match its shape and
// current card count with a skeleton so navigation streams in at the same
// layout it resolves to.
export default function CategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <ProductGridSkeleton count={10} columns="grid-cols-2 md:grid-cols-3 lg:grid-cols-4" />
    </div>
  );
}
