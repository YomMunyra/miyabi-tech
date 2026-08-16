// Categories index streams in as an editorial row list — match its header and
// row composition (compact 4:3 thumb, label bars, count line) with a skeleton
// so navigation reads at the same layout it resolves to.
export default function CategoriesLoading() {
  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="animate-pulse">
        <div className="h-3 w-16 rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="mt-2 h-6 w-56 rounded bg-zinc-100 dark:bg-zinc-800" />
      </div>

      <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
        {Array.from({ length: 6 }).map((_, index) => (
          <li key={index} className="flex animate-pulse items-center gap-6 py-6">
            <div className="aspect-[4/3] w-32 shrink-0 rounded-md border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-800 sm:w-52" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3 w-40 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-4 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-4 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}