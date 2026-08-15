import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

// Category detail streams in a product grid (same 4-column shape as the
// products listing) — match it with a skeleton showing three full rows.
export default function CategoryDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <ProductGridSkeleton count={12} />
    </div>
  );
}
