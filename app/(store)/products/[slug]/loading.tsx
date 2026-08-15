// Product detail streams in as a two-pane layout (image gallery | info) —
// show a matching skeleton so navigation holds the page shape.
export default function ProductDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="animate-pulse overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800">
          <div className="aspect-[4/3] w-full bg-zinc-100 dark:bg-zinc-800" />
        </div>

        <div className="animate-pulse">
          <div className="h-3 w-1/4 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="mt-3 h-6 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="mt-4 h-5 w-1/3 rounded bg-zinc-100 dark:bg-zinc-800" />

          <div className="mt-6 space-y-2">
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-3 w-2/3 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>

          <div className="mt-6 h-11 w-40 rounded-md bg-zinc-100 dark:bg-zinc-800" />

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
