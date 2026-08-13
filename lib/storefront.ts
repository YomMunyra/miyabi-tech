// Storefront presentation helpers.
//
// Kept separate from the services so the thresholds and rules are unit-tested
// and shared by every card/detail rendering of stock.

export const LOW_STOCK_THRESHOLD = 5;

export type StockStatus = "in" | "low" | "out";

export function stockStatus(stock: number): StockStatus {
  if (stock <= 0) return "out";
  if (stock <= LOW_STOCK_THRESHOLD) return "low";
  return "in";
}
