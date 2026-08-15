// Reusable empty state for storefront lists (products, categories). Includes
// an optional action link so users can recover without navigating away. The
// `compact` variant scales down padding and the glyph for dense admin layouts.

import Link from "next/link";

export function EmptyState({
  title,
  message,
  actionHref,
  actionLabel,
  compact = false,
}: {
  title: string;
  message?: string;
  actionHref?: string;
  actionLabel?: string;
  compact?: boolean;
}) {
  const action =
    "rounded-md bg-steel-700 px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400";

  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 text-center ${compact ? "py-10" : "py-16"}`}
    >
      <div
        className={`flex items-center justify-center rounded-full border border-dashed border-steel-300 font-mono text-steel-500 dark:border-steel-800 dark:text-steel-400 ${compact ? "h-10 w-10 text-xl" : "h-14 w-14 text-2xl"}`}
      >
        {"∅"}
      </div>
      <h2 className={`font-semibold text-foreground ${compact ? "text-base" : "text-lg"}`}>{title}</h2>
      {message && <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">{message}</p>}
      {actionHref && actionLabel && (
        <Link href={actionHref} className={`${action} mt-2`}>
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
