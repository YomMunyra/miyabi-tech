// Shared storefront presentation classes. Deliberately small — only the
// genuinely duplicated class strings from the home page and its cards live
// here, so the whole storefront keeps the Precision Catalog look (steel
// accent, zinc hairlines, mono eyebrows) without a heavy abstraction.
// Mirrors the admin styles module (components/admin/styles.ts).

// Consistent tabular numeral styling for stacked figures (prices, indexes).
export const num = "tabular-nums";

// Mono uppercase eyebrow used above every section <h2>.
export const eyebrow =
  "font-mono text-xs font-medium uppercase tracking-widest text-steel-700 dark:text-steel-400";

// Mono "View all" link closing a section header row.
export const sectionLink =
  "font-mono text-sm text-steel-700 underline underline-offset-4 dark:text-steel-400";

export const buttonPrimary =
  "rounded-md bg-steel-700 px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400";

// Mono uppercase caption for form fields in the filter strip.
export const fieldLabel =
  "font-mono text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400";

// Shared form control (text/number/select). Hairline, paper, steel focus.
export const input =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400";

export const buttonGhost =
  "rounded-md border border-zinc-300 px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-zinc-700 transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:text-zinc-100 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400";

// Shared product/category card link frame: hairline border, paper background,
// steel hover, visible keyboard focus.
export const cardLink =
  "group relative block overflow-hidden rounded-md border border-zinc-200 bg-white transition-colors duration-200 hover:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-steel-400 dark:focus-visible:outline-steel-400";

// Hairline rule separating a card's image well from its body.
export const cardImageRule = "border-b border-zinc-100 dark:border-zinc-800";

// Mono category eyebrow on product cards.
export const productCategory =
  "font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400";

// Styled monogram fallback for a missing image file (never a broken <img>).
export const cardMonogram =
  "flex aspect-[4/3] w-full items-center justify-center bg-steel-50 font-mono font-bold text-steel-300 dark:bg-zinc-900 dark:text-zinc-700";