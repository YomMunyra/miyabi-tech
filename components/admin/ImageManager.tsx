"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Client-side product image manager for the admin product rows.
//
// Lists a product's images with thumbnails and per-image actions (make
// primary / remove), plus a small upload form. Every action hits the admin
// upload/images APIs with the CSRF token and a multipart body; the server
// persists (and validates magic bytes / size) before the UI updates. State is
// refreshed from the server's response — the image list is never guessed.

export type ImageRow = {
  id: number;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
};

const buttonGhost =
  "rounded-md border border-zinc-300 px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

export function ImageManager({ productId, images }: { productId: number; images: ImageRow[] }) {
  const router = useRouter();
  const [rows, setRows] = useState<ImageRow[]>(images);
  const [csrfToken, setCsrfToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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

  async function apply(response: Response): Promise<boolean> {
    setError(null);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error ?? "Request failed.");
      return false;
    }
    if (Array.isArray(data.images)) {
      setRows(data.images);
    }
    router.refresh();
    return true;
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    const form = new FormData(event.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setError("Please choose an image to upload.");
      setPending(false);
      return;
    }
    const body = new FormData();
    body.append("file", file);
    body.append("productId", String(productId));
    try {
      const res = await fetch("/api/admin/uploads", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
        body,
      });
      await apply(res);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
      event.currentTarget.reset();
    }
  }

  async function handleSetPrimary(imageId: number) {
    setPending(true);
    try {
      const res = await fetch(`/api/admin/images/${imageId}`, {
        method: "PATCH",
        headers: { "X-CSRF-Token": csrfToken },
      });
      await apply(res);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  async function handleRemove(imageId: number) {
    setPending(true);
    try {
      const res = await fetch(`/api/admin/images/${imageId}`, {
        method: "DELETE",
        headers: { "X-CSRF-Token": csrfToken },
      });
      await apply(res);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
      <h4 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">Images</h4>
      {error && <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">No images yet.</p>
      ) : (
        <ul className="mt-2 flex flex-wrap gap-3">
          {rows.map((image) => (
            <li key={image.id} className="flex flex-col gap-1 rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={image.url}
                alt={image.alt ?? "Product image"}
                className={`h-16 w-16 rounded object-cover ${image.isPrimary ? "ring-2 ring-steel-600 dark:ring-steel-400" : ""}`}
              />
              <div className="flex gap-1">
                {image.isPrimary ? (
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">Primary</span>
                ) : (
                  <button type="button" onClick={() => handleSetPrimary(image.id)} disabled={pending} className={buttonGhost}>
                    Make primary
                  </button>
                )}
                <button type="button" onClick={() => handleRemove(image.id)} disabled={pending} className={buttonGhost}>
                  Remove
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleUpload} className="mt-3 flex flex-wrap items-center gap-2">
        <input
          type="file"
          name="file"
          accept="image/png,image/jpeg,image/gif,image/webp"
          disabled={pending}
          className="font-mono text-sm text-zinc-600 file:mr-2 file:rounded-md file:border-0 file:bg-zinc-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-zinc-700 hover:file:bg-zinc-200 dark:text-zinc-400 dark:file:bg-zinc-800 dark:file:text-zinc-300"
        />
        <button type="submit" disabled={pending || !csrfToken} className={buttonGhost}>
          {pending ? "Uploading…" : "Upload"}
        </button>
      </form>
    </div>
  );
}
