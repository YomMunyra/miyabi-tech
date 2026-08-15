import { ProductGridSkeleton } from "@/components/store/ProductGridSkeleton";

// Products listing loads a card grid — show a matching skeleton in the same
// content container so navigation doesn't jump between a spinner and the grid.
export default function ProductsLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <ProductGridSkeleton count={12} />
    </div>
  );
}
