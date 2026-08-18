"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageManager } from "@/components/admin/ImageManager";
import type { ImageRow } from "@/components/admin/ImageManager";
import { buttonGhost, buttonPrimary, input, label, num } from "@/components/admin/styles";
import { AdminTable, tableBody, tableCell, tableHeader, tableRow } from "@/components/admin/AdminTable";
import { formatPrice } from "@/lib/format";
import { stockStatus } from "@/lib/storefront";
import { EmptyState } from "@/components/store/EmptyState";

// Client-side product manager for the admin area.
//
// Renders a create form and a dense catalog table of products with inline
// edit, a two-step delete confirm and a per-product image manager. Every
// action hits the admin API with the CSRF token; the server persists to SQLite
// before the UI updates (no fake states).

export type AdminProductRow = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  price: string;
  stock: number;
  isActive: boolean;
  categoryId: number;
  categoryName: string;
  imageUrl: string | null;
  images: ImageRow[];
};

type ApiProduct = {
  id: number;
  name: string;
  slug: string;
  sku: string;
  description: string | null;
  price: unknown;
  stock: number;
  isActive: boolean;
  category: { id: number; name: string };
  images?: { id: number; url: string; alt: string | null; sortOrder: number; isPrimary: boolean }[];
};

function fromApi(product: ApiProduct): AdminProductRow {
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    sku: product.sku,
    description: product.description ?? null,
    price: String(product.price),
    stock: product.stock,
    isActive: product.isActive,
    categoryId: product.category.id,
    categoryName: product.category.name,
    imageUrl: product.images?.find((image) => image.isPrimary)?.url ?? product.images?.[0]?.url ?? null,
    images: (product.images ?? []).map((image) => ({
      id: image.id,
      url: image.url,
      alt: image.alt,
      sortOrder: image.sortOrder,
      isPrimary: image.isPrimary,
    })),
  };
}

export function ProductManager({
  products,
  categories,
}: {
  products: AdminProductRow[];
  categories: { id: number; name: string }[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<AdminProductRow[]>(products);
  const [csrfToken, setCsrfToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);
  const [expandedImagesId, setExpandedImagesId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setCsrfToken(data.csrfToken ?? "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function runRequest(
    request: () => Promise<Response>,
  ): Promise<{ ok: boolean; data?: { product?: ApiProduct; error?: string } }> {
    setPending(true);
    setError(null);
    try {
      const res = await request();
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        setPending(false);
        return { ok: false };
      }
      router.refresh();
      setPending(false);
      return { ok: true, data };
    } catch {
      setError("Could not reach the server. Please try again.");
      setPending(false);
      return { ok: false };
    }
  }

  function headers() {
    return {
      "Content-Type": "application/json",
      "X-CSRF-Token": csrfToken,
    };
  }

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await runRequest(() =>
      fetch("/api/admin/products", {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          name: form.get("name"),
          sku: form.get("sku"),
          price: form.get("price"),
          stock: form.get("stock"),
          categoryId: form.get("categoryId"),
          description: form.get("description") || null,
          isActive: form.get("isActive") === "on",
        }),
      }),
    );
    const created = result.data?.product;
    if (result.ok && created) {
      setRows((prev) => [fromApi(created), ...prev]);
      event.currentTarget.reset();
    }
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await runRequest(() =>
      fetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        headers: headers(),
        body: JSON.stringify({
          name: form.get("name"),
          sku: form.get("sku"),
          price: form.get("price"),
          stock: form.get("stock"),
          categoryId: form.get("categoryId"),
          description: form.get("description") || null,
          isActive: form.get("isActive") === "on",
        }),
      }),
    );
    const updated = result.data?.product;
    if (result.ok && updated) {
      setRows((prev) => prev.map((row) => (row.id === id ? fromApi(updated) : row)));
      setEditingId(null);
    }
  }

  async function handleDelete(id: number) {
    if (confirmingDeleteId !== id) {
      setConfirmingDeleteId(id);
      return;
    }
    setConfirmingDeleteId(null);
    const result = await runRequest(() =>
      fetch(`/api/admin/products/${id}`, {
        method: "DELETE",
        headers: { "X-CSRF-Token": csrfToken },
      }),
    );
    if (result.ok) {
      setRows((prev) => prev.filter((row) => row.id !== id));
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-8">
      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <section>
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 className="font-mono text-sm font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Add product</h2>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">Images can be added after the product is created.</span>
        </div>
        <form onSubmit={handleCreate} className="mt-3 grid grid-cols-1 gap-3 rounded-md border border-zinc-200 p-4 sm:grid-cols-2 lg:grid-cols-3 dark:border-zinc-800">
          <label className="flex flex-col gap-1">
            <span className={label}>Name</span>
            <input name="name" required minLength={2} maxLength={200} className={input} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>SKU</span>
            <input name="sku" required minLength={2} maxLength={50} className={input} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Category</span>
            <select name="categoryId" required className={input} defaultValue={categories[0]?.id ?? ""}>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Price (USD)</span>
            <input name="price" type="number" required min="0.01" step="0.01" className={input} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={label}>Stock</span>
            <input name="stock" type="number" required min="0" step="1" className={input} defaultValue="0" />
          </label>
          <label className="flex h-9 items-center gap-2 text-sm">
            <input name="isActive" type="checkbox" defaultChecked className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700" />
            Active (visible in store)
          </label>
          <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-3">
            <span className={label}>Description</span>
            <textarea name="description" rows={2} maxLength={2000} className={input} />
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <button type="submit" disabled={pending || !csrfToken} className={buttonPrimary}>
              {pending ? "Saving…" : "Add product"}
            </button>
          </div>
        </form>
      </section>

      {rows.length === 0 && <EmptyState compact title="No products yet" message="Add one above." />}

      <AdminTable minWidth="960px">
        <thead className={tableHeader}>
          <tr>
            <th scope="col" className={tableCell}>Product</th>
            <th scope="col" className={`${tableCell} text-right`}>Price</th>
            <th scope="col" className={`${tableCell} text-right`}>Stock</th>
            <th scope="col" className={tableCell}>Status</th>
            <th scope="col" className={tableCell}>Actions</th>
          </tr>
        </thead>
        <tbody className={tableBody}>
          {rows.map((row) => {
            const status = stockStatus(row.stock);
            return (
              <Fragment key={row.id}>
                {editingId === row.id ? (
                  <tr className="bg-zinc-50/50 dark:bg-zinc-900/30">
                    <td colSpan={5} className={tableCell}>
                      <form
                        onSubmit={(event) => handleUpdate(event, row.id)}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
                      >
                        <label className="flex flex-col gap-1 lg:col-span-2">
                          <span className={label}>Name</span>
                          <input name="name" defaultValue={row.name} required minLength={2} maxLength={200} className={input} />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className={label}>SKU</span>
                          <input name="sku" defaultValue={row.sku} required minLength={2} maxLength={50} className={input} />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className={label}>Category</span>
                          <select name="categoryId" defaultValue={row.categoryId} className={input}>
                            {categories.map((category) => (
                              <option key={category.id} value={category.id}>
                                {category.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className={label}>Price (USD)</span>
                          <input name="price" defaultValue={row.price} type="number" required min="0.01" step="0.01" className={input} />
                        </label>
                        <label className="flex flex-col gap-1">
                          <span className={label}>Stock</span>
                          <input name="stock" defaultValue={row.stock} type="number" required min="0" step="1" className={input} />
                        </label>
                        <label className="flex flex-col gap-1 sm:col-span-2 lg:col-span-4">
                          <span className={label}>Description</span>
                          <textarea name="description" defaultValue={row.description ?? ""} rows={2} maxLength={2000} className={input} />
                        </label>
                        <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2 lg:col-span-5">
                          <label className="flex h-9 items-center gap-2 text-sm">
                            <input name="isActive" type="checkbox" defaultChecked={row.isActive} className="h-4 w-4 rounded border-zinc-300 dark:border-zinc-700" />
                            Active (visible in store)
                          </label>
                          <div className="flex flex-wrap items-center gap-2">
                            <button type="submit" disabled={pending} className={buttonPrimary}>
                              {pending ? "Saving…" : "Save"}
                            </button>
                            <button type="button" onClick={() => setEditingId(null)} className={buttonGhost}>
                              Cancel
                            </button>
                          </div>
                        </div>
                      </form>
                    </td>
                  </tr>
                ) : (
                  <tr className={tableRow}>
                    <td className={tableCell}>
                      <div className="flex items-center gap-3">
                        {row.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail for a validated public asset
                          <img
                            src={row.imageUrl}
                            alt={row.name}
                            className="h-16 w-16 shrink-0 rounded-sm border border-zinc-200 object-cover dark:border-zinc-800"
                          />
                        ) : (
                          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-sm bg-steel-50 font-mono text-2xl font-bold text-steel-300 dark:bg-zinc-900 dark:text-zinc-700">
                            {row.name.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <span className="font-medium text-foreground">{row.name}</span>
                          <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">
                            {row.categoryName} · SKU {row.sku}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className={`${tableCell} text-right`}>
                      <span className={`font-mono font-medium text-foreground ${num}`}>{formatPrice(row.price)}</span>
                    </td>
                    <td className={`${tableCell} text-right`}>
                      <span className={`font-mono text-sm font-medium text-foreground ${num}`}>{row.stock}</span>
                      {status === "low" && (
                        <span className="ml-1.5 font-mono text-xs text-amber-700 dark:text-amber-300">low</span>
                      )}
                      {status === "out" && (
                        <span className="ml-1.5 font-mono text-xs text-red-700 dark:text-red-400">out</span>
                      )}
                    </td>
                    <td className={tableCell}>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-xs ${
                          row.isActive
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                            : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                        }`}
                      >
                        {row.isActive ? "ACTIVE" : "HIDDEN"}
                      </span>
                    </td>
                    <td className={tableCell}>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setExpandedImagesId(expandedImagesId === row.id ? null : row.id)}
                          className={buttonGhost}
                        >
                          {expandedImagesId === row.id ? "Hide images" : "Images"}
                        </button>
                        <button type="button" onClick={() => setEditingId(row.id)} className={buttonGhost}>
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(row.id)}
                          className={`${buttonGhost} ${
                            confirmingDeleteId === row.id ? "border-red-300 text-red-600 dark:border-red-800 dark:text-red-400" : ""
                          }`}
                        >
                          {confirmingDeleteId === row.id ? "Confirm delete" : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                )}
                {expandedImagesId === row.id && (
                  <tr className="bg-zinc-50/50 dark:bg-zinc-900/30">
                    <td colSpan={5} className={tableCell}>
                      <ImageManager productId={row.id} images={row.images} />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </AdminTable>
    </div>
  );
}