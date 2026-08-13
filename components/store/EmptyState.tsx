// Reusable empty state for storefront lists (products, categories). Includes
// an optional action link so users can recover without navigating away.

import Link from "next/link";

export function EmptyState({
  title,
  message,
  actionHref,
  actionLabel,
}: {
  title: string;
  message?: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  const action =
    "rounded-md bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-500 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300 dark:focus-visible:outline-zinc-300";

  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-dashed border-zinc-300 text-2xl text-zinc-400 dark:border-zinc-700 dark:text-zinc-500">
        {"∅"}
      </div>
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      {message && <p className="max-w-md text-sm text-zinc-600 dark:text-zinc-400">{message}</p>}
      {actionHref && actionLabel && (
        <Link href={actionHref} className={`${action} mt-2`}>
          {actionLabel}
        </Link>
      )}
    </div>
  );
}
