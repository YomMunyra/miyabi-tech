export default function ProductDetailLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="h-4 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
      <div className="mt-6 grid gap-8 lg:grid-cols-2">
        <div className="animate-pulse">
          <div className="aspect-square w-full rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800" />
        </div>
        <div className="animate-pulse space-y-4">
          <div className="h-3 w-24 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-8 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-7 w-32 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-4 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
          <div className="h-32 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
        </div>
      </div>
    </div>
  );
}
