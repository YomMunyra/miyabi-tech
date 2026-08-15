import Link from "next/link";

// Link-based pagination for the product listing. `buildHref` is provided by
// the page so the current filters/sort are preserved across pages.
export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;

  const pages: (number | "ellipsis")[] = [];
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      pages.push(p);
    } else if (pages[pages.length - 1] !== "ellipsis") {
      pages.push("ellipsis");
    }
  }

  const base =
    "rounded-md border border-zinc-300 px-3 py-1.5 text-sm transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";
  const current =
    "rounded-md bg-steel-700 px-3 py-1.5 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:bg-steel-400 dark:text-steel-950 dark:focus-visible:outline-steel-400";

  return (
    <nav className="flex items-center justify-center gap-1.5 py-8" aria-label="Pagination">
      {page > 1 ? (
        <Link href={buildHref(page - 1)} className={base} rel="prev">
          Previous
        </Link>
      ) : (
        <span className="px-3 py-1.5 text-sm text-zinc-300 dark:text-zinc-600">Previous</span>
      )}

      {pages.map((p, i) =>
        p === "ellipsis" ? (
          <span key={`e-${i}`} className="px-2 py-1.5 text-sm text-zinc-400">
            …
          </span>
        ) : (
          <Link key={p} href={buildHref(p)} className={p === page ? current : base} aria-current={p === page ? "page" : undefined}>
            {p}
          </Link>
        ),
      )}

      {page < totalPages ? (
        <Link href={buildHref(page + 1)} className={base} rel="next">
          Next
        </Link>
      ) : (
        <span className="px-3 py-1.5 text-sm text-zinc-300 dark:text-zinc-600">Next</span>
      )}
    </nav>
  );
}
