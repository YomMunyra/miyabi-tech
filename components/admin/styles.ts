// Shared admin presentation classes. Deliberately small — only the genuinely
// duplicated class strings from the admin client managers live here, so the
// operations console stays visually consistent without a heavy abstraction.
// Reuses the Precision Catalog tokens (steel accent, zinc hairlines).

// Consistent tabular numeral styling for stacked figures (prices, stock
// counts): one source so numeric columns align.
export const num = "tabular-nums";

export const input = `rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm ${num} focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400`;

export const buttonPrimary =
  "rounded-md bg-steel-700 px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400";

export const buttonGhost =
  "rounded-md border border-zinc-300 px-3 py-2 font-mono text-sm font-medium text-zinc-700 transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

export const buttonGhostCompact =
  "rounded-md border border-zinc-300 px-3 py-1.5 font-mono text-xs font-medium text-zinc-700 transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:text-zinc-300 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

export const label = "font-mono text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400";