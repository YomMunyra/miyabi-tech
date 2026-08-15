import type { OrderStatus } from "@/app/generated/prisma/enums";

// Admin-local order lifecycle stepper (P-G).
//
// Renders the documented happy path PENDING → PAID → PROCESSING → SHIPPED →
// DELIVERED with CANCELLED as the terminal exception state. Strictly
// presentational (no interaction, no timestamps): the current status is
// emphasized, completed states read quieter, future states stay subdued, and
// a cancelled order is called out in red. Kept admin-local so the shared
// storefront StatusBadge is untouched.

const HAPPY_PATH: OrderStatus[] = ["PENDING", "PAID", "PROCESSING", "SHIPPED", "DELIVERED"];

// Subtle per-status accent for the current step only — everything else stays
// in the steel/zinc operations palette.
const STATUS_DOT: Record<OrderStatus, string> = {
  PENDING: "bg-amber-500",
  PAID: "bg-sky-500",
  PROCESSING: "bg-slate-500",
  SHIPPED: "bg-steel-500",
  DELIVERED: "bg-emerald-500",
  CANCELLED: "bg-red-500",
};

export function OrderLifecycle({ status }: { status: OrderStatus }) {
  const cancelled = status === "CANCELLED";
  const currentIndex = cancelled ? -1 : HAPPY_PATH.indexOf(status);

  return (
    <ol
      aria-label={cancelled ? "Order lifecycle — cancelled exception" : `Order lifecycle — currently ${status.toLowerCase()}`}
      className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-3 rounded-md border border-zinc-200 px-4 py-3 dark:border-zinc-800"
    >
      {HAPPY_PATH.map((step, index) => {
        const done = !cancelled && index < currentIndex;
        const current = !cancelled && index === currentIndex;
        const dot = current
          ? `h-2.5 w-2.5 rounded-full ${STATUS_DOT[step]} ring-2 ring-zinc-200 dark:ring-zinc-800`
          : done
            ? "h-2.5 w-2.5 rounded-full bg-steel-500 dark:bg-steel-400"
            : "h-2.5 w-2.5 rounded-full border border-zinc-300 dark:border-zinc-700";
        const label = current ? "text-foreground font-semibold" : "text-zinc-400 dark:text-zinc-500";
        return (
          <li key={step} aria-current={current ? "step" : undefined} className="flex items-center gap-2">
            <span aria-hidden="true" className={dot} />
            <span className={`font-mono text-xs uppercase tracking-wide ${label}`}>{step}</span>
            {index < HAPPY_PATH.length - 1 && (
              <span aria-hidden="true" className="ml-1 h-px w-5 bg-zinc-200 dark:bg-zinc-800" />
            )}
          </li>
        );
      })}
      {cancelled && (
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-red-100 dark:ring-red-950" />
          <span className="font-mono text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-400">Cancelled</span>
        </li>
      )}
    </ol>
  );
}