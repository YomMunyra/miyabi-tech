import { getCurrentUser } from "@/lib/auth";
import { listCategories } from "@/lib/services/categories";
import { getCartItemCount } from "@/lib/services/cart";
import { StoreHeader } from "@/components/store/StoreHeader";
import { StoreFooter } from "@/components/store/StoreFooter";
import { AgentationToolbar } from "@/components/store/AgentationToolbar";

// Storefront shell: shared header (nav, search, category browse) and footer.
// The wrapper is a <div>, not <main>, because leaf pages render their own
// <main> — nesting <main> elements is invalid HTML.
export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [user, categories] = await Promise.all([getCurrentUser(), listCategories()]);
  const cartCount = user ? await getCartItemCount(user.id) : 0;

  return (
    <div className="flex min-h-full flex-col">
      <StoreHeader user={user} categories={categories} cartCount={cartCount} />
      <div id="main-content" className="flex flex-1 flex-col">
        {children}
      </div>
      <StoreFooter />
      {/* Agentation is a developer annotation/feedback toolbar — it must never
          ship to the customer storefront, so it is only mounted outside the
          production build (the production bundle leaves it out entirely). */}
      {process.env.NODE_ENV !== "production" && <AgentationToolbar />}
    </div>
  );
}
