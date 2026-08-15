"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { EmptyState } from "@/components/store/EmptyState";

// Client-side category manager for the admin area.
//
// Create form + list of categories with inline edit and a two-step delete
// confirm. Every action hits the admin API with the CSRF token; the server
// persists to SQLite before the UI updates. Categories that still have
// products cannot be deleted (the server rejects with 409).

export type AdminCategoryRow = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
};

const input =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400";
const buttonPrimary =
  "rounded-md bg-steel-700 px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400";
const buttonGhost =
  "rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm font-medium text-zinc-700 transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";
const label = "font-mono text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400";

export function CategoryManager({ categories }: { categories: AdminCategoryRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<AdminCategoryRow[]>(categories);
  const [csrfToken, setCsrfToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<number | null>(null);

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
  ): Promise<{ ok: boolean; data?: { category?: AdminCategoryRow } }> {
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

  async function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await runRequest(() =>
      fetch("/api/admin/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          name: form.get("name"),
          description: form.get("description") || null,
        }),
      }),
    );
    const created = result.data?.category;
    if (result.ok && created) {
      setRows((prev) => [created, ...prev]);
      event.currentTarget.reset();
    }
  }

  async function handleUpdate(event: React.FormEvent<HTMLFormElement>, id: number) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const result = await runRequest(() =>
      fetch(`/api/admin/categories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({
          name: form.get("name"),
          description: form.get("description") || null,
        }),
      }),
    );
    const updated = result.data?.category;
    if (result.ok && updated) {
      setRows((prev) => prev.map((row) => (row.id === id ? updated : row)));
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
      fetch(`/api/admin/categories/${id}`, {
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
        <h2 className="font-mono text-sm font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Add category</h2>
        <form onSubmit={handleCreate} className="mt-3 grid grid-cols-1 gap-3 rounded-md border border-zinc-200 p-4 sm:grid-cols-2 dark:border-zinc-800">
          <label className="flex flex-col gap-1">
            <span className={label}>Name</span>
            <input name="name" required minLength={2} maxLength={100} className={input} placeholder="e.g. Power Supplies…" />
          </label>
          <div className="flex items-end">
            <button type="submit" disabled={pending || !csrfToken} className={buttonPrimary}>
              {pending ? "Saving…" : "Add category"}
            </button>
          </div>
          <label className="flex flex-col gap-1 sm:col-span-2">
            <span className={label}>Description</span>
            <textarea name="description" rows={2} maxLength={500} className={input} />
          </label>
        </form>
      </section>

      {rows.length === 0 && <EmptyState compact title="No categories yet" message="Add one above." />}

      <section className="flex flex-col gap-4">
        {rows.map((row) => (
          <div key={row.id} className="rounded-md border border-zinc-200 p-4 dark:border-zinc-800">
            {editingId === row.id ? (
              <form onSubmit={(event) => handleUpdate(event, row.id)} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input name="name" defaultValue={row.name} required minLength={2} maxLength={100} className={input} />
                <div className="flex items-end gap-2">
                  <button type="submit" disabled={pending} className={buttonPrimary}>
                    {pending ? "Saving…" : "Save"}
                  </button>
                  <button type="button" onClick={() => setEditingId(null)} className={buttonGhost}>
                    Cancel
                  </button>
                </div>
                <textarea name="description" defaultValue={row.description ?? ""} rows={2} maxLength={500} className={`${input} sm:col-span-2`} />
              </form>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h3 className="font-medium text-foreground">{row.name}</h3>
                  <p className="mt-1 font-mono text-sm text-zinc-500 dark:text-zinc-400">
                    /{row.slug} · {row.productCount} item{row.productCount === 1 ? "" : "s"}
                  </p>
                  {row.description && <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{row.description}</p>}
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" onClick={() => setEditingId(row.id)} className={buttonGhost}>
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(row.id)}
                    disabled={row.productCount > 0}
                    title={row.productCount > 0 ? "Categories with products cannot be deleted" : "Delete category"}
                    className={`${buttonGhost} ${
                      confirmingDeleteId === row.id ? "border-red-300 text-red-600 dark:border-red-800 dark:text-red-400" : ""
                    }`}
                  >
                    {confirmingDeleteId === row.id ? "Confirm delete" : "Delete"}
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
