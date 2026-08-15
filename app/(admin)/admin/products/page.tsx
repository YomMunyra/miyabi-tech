import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listAdminProducts } from "@/lib/services/products";
import { listCategories } from "@/lib/services/categories";
import { isPublicAsset } from "@/lib/image";
import { ProductManager } from "@/components/admin/ProductManager";
import type { AdminProductRow } from "@/components/admin/ProductManager";

export const metadata: Metadata = {
  title: "Products — Admin",
};

export default async function AdminProductsPage() {
  // Server-side authorization (defense in depth — the proxy already gates
  // /admin, but the page re-checks the session + role from the database).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const [products, categories] = await Promise.all([listAdminProducts(), listCategories()]);

  const rows: AdminProductRow[] = products.map((product) => {
    const candidate =
      product.images.find((image) => image.isPrimary)?.url ?? product.images[0]?.url ?? null;
    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      description: product.description,
      price: product.price.toString(),
      stock: product.stock,
      isActive: product.isActive,
      categoryId: product.category.id,
      categoryName: product.category.name,
      imageUrl: candidate && isPublicAsset(candidate) ? candidate : null,
      images: product.images.map((image) => ({
        id: image.id,
        url: image.url,
        alt: image.alt,
        sortOrder: image.sortOrder,
        isPrimary: image.isPrimary,
      })),
    };
  });

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Catalog</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Products</h1>
      </div>
      <ProductManager
        products={rows}
        categories={categories.map((category) => ({ id: category.id, name: category.name }))}
      />
    </div>
  );
}
