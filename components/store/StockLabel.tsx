// Shared stock availability label for product cards. One source of the exact
// in / low / out wording and colors so every card reads identically.

import { stockStatus } from "@/lib/storefront";

export function StockLabel({ stock }: { stock: number }) {
  const status = stockStatus(stock);
  const tone =
    status === "out"
      ? "text-red-600 dark:text-red-400"
      : status === "low"
        ? "text-amber-600 dark:text-amber-400"
        : "text-emerald-600 dark:text-emerald-400";
  const text =
    status === "out" ? "Out of stock" : status === "low" ? `Only ${stock} left` : "In stock";

  return <span className={`font-mono text-xs ${tone}`}>{text}</span>;
}