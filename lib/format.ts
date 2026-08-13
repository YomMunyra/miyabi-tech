// Presentation helpers for money and text.
//
// Money is `Prisma.Decimal` at rest; it is serialized as a string over the
// wire and rendered here. Formatting always goes through a string so display
// values never depend on float rounding.

export function formatPrice(value: number | string | { toString(): string }): string {
  const num = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(num)) return "—";
  return `$${num.toFixed(2)}`;
}
