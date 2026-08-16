// Product detail streams in as a two-pane layout (image gallery | spec/panel) —
// show a matching skeleton so navigation holds the page shape. The right pane
// mirrors the redesigned hierarchy: identity, price/availability, CTA,
// description, spec sheet.

const bar = "animate-pulse rounded bg-zinc-100 dark:bg-zinc-800";

export default function ProductDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="animate-pulse h-3 w-48 rounded bg-zinc-100 dark:bg-zinc-800" />

      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div className="overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800">
          <div className={`${bar} aspect-[4/3] w-full`} />
          <div className="grid grid-cols-4 gap-3 p-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className={`${bar} aspect-[4/3] w-full rounded-md`} />
            ))}
          </div>
        </div>

        <div className="animate-pulse min-w-0">
          <div className="h-3 w-24 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="mt-3 h-8 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />

          <div className="mt-5 space-y-4 border-t border-zinc-200 pt-4 dark:border-zinc-800">
            <div className="flex items-baseline justify-between gap-4">
              <div className="h-3 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-7 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <div className="h-3 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-3 w-24 rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
          </div>

          <div className="mt-6 h-12 w-full rounded-md bg-zinc-100 dark:bg-zinc-800" />

          <div className="mt-8 space-y-2">
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>

          <div className="mt-8 max-w-sm space-y-3 rounded-md border border-zinc-100 p-4 dark:border-zinc-800">
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        </div>
      </div>
    </div>
  );
}