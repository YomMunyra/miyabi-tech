// Header search box — a plain GET form to /products so it works without
// JavaScript and is crawlable. Reuses the existing listProducts search (`q`).

export function SearchBar({ className = "" }: { className?: string }) {
  return (
    <form method="get" action="/products" role="search" className={className}>
      <label htmlFor="header-search" className="sr-only">
        Search products
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2">
          <svg
            className="h-4 w-4 text-zinc-400"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 10a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </span>
        <input
          id="header-search"
          name="q"
          type="search"
          placeholder="Search products…"
          className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pl-8 pr-3 font-mono text-sm text-foreground placeholder:text-zinc-400 focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400"
        />
      </div>
    </form>
  );
}
