"use client";

// Product image gallery with a thumbnail strip. Renders the selected image
// large with a row of thumbnails below; the active thumbnail is highlighted.
// Only ever receives image rows whose files exist (the detail page filters
// them with isPublicAsset, a Server Component-only check), so a missing file
// can never produce a broken <img> here.

import { useState } from "react";

type GalleryImage = { url: string; alt: string | null };

export function ProductGallery({ images, name }: { images: GalleryImage[]; name: string }) {
  const [selected, setSelected] = useState(0);
  const active = images[selected] ?? images[0];

  if (!active) return null;

  return (
    <div>
      <div className="overflow-hidden rounded-md border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        {/* eslint-disable-next-line @next/next/no-img-element -- dynamic product files that may not exist yet */}
        <img src={active.url} alt={active.alt ?? name} className="aspect-[4/3] w-full object-cover" />
      </div>

      {images.length > 1 && (
        <div className="mt-3 grid grid-cols-4 gap-3">
          {images.map((image, index) => (
            <button
              key={image.url}
              type="button"
              onClick={() => setSelected(index)}
              aria-label={`View image ${index + 1} of ${images.length}`}
              aria-pressed={index === selected}
              className={`group overflow-hidden rounded-md border bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:bg-zinc-900 dark:focus-visible:outline-steel-400 ${
                index === selected
                  ? "border-steel-600 dark:border-steel-400"
                  : "border-zinc-200 hover:border-steel-600 dark:border-zinc-800 dark:hover:border-steel-400"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- dynamic product files that may not exist yet */}
              <img
                src={image.url}
                alt={image.alt ?? `${name} thumbnail ${index + 1}`}
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
