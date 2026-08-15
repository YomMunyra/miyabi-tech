// Presentational status badge for orders. Maps each OrderStatus to a human
// label and color, keeping the mapping in one place for the order history,
// order detail and (later) admin pages.

import type { OrderStatus } from "@/app/generated/prisma/enums";

const statusMeta: Record<OrderStatus, { label: string; className: string }> = {
  PENDING: {
    label: "Pending",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
  PAID: {
    label: "Paid",
    className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  },
  PROCESSING: {
    label: "Processing",
    className: "bg-slate-100 text-slate-700 dark:bg-slate-900 dark:text-slate-300",
  },
  SHIPPED: {
    label: "Shipped",
    className: "bg-steel-100 text-steel-700 dark:bg-steel-950 dark:text-steel-400",
  },
  DELIVERED: {
    label: "Delivered",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = statusMeta[status] ?? statusMeta.PENDING;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.className}`}>
      {meta.label}
    </span>
  );
}
