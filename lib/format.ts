// Presentation helpers for money, text and dates.
//
// Money is `Prisma.Decimal` at rest; it is serialized as a string over the
// wire and rendered here. Formatting always goes through a string so display
// values never depend on float rounding. Dates are rendered from ISO strings
// with fixed month abbreviations so admin surfaces show compact, deterministic
// labels (e.g. "AUG 16") regardless of operator locale.

export function formatPrice(value: number | string | { toString(): string }): string {
  const num = typeof value === "number" ? value : Number(value.toString());
  if (!Number.isFinite(num)) return "—";
  return `$${num.toFixed(2)}`;
}

const MONTHS = [
  "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
  "JUL", "AUG", "SEP", "OCT", "NOV", "DEC",
];

function toDate(value: Date | string): Date | null {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

// Compact stamped date, e.g. "AUG 16".
export function formatShortDate(value: Date | string): string {
  const date = toDate(value);
  if (!date) return "—";
  return `${MONTHS[date.getMonth()]} ${String(date.getDate()).padStart(2, "0")}`;
}

// Compact stamped date with 12-hour time, e.g. "AUG 16 · 2:30 PM".
export function formatShortDateTime(value: Date | string): string {
  const date = toDate(value);
  if (!date) return "—";
  const hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const suffix = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${formatShortDate(date)} · ${hour12}:${minutes} ${suffix}`;
}
