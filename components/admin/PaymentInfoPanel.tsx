// Admin payment information panel (KHQR-E) — read-only.
//
// Renders the Payment record for an order when one exists, or a restrained
// "No payment record." empty state (orders created before KHQR, or orders that
// never had a Payment row, must never crash the page). Everything displayed
// comes from the persisted Payment via the existing getPaymentByOrder service:
// the server is the only source of these fields and nothing here writes back.
//
// Order status and Payment status are intentionally shown as the separate,
// related concepts they are — this panel never changes either, and no order
// status is derived from the payment status. The full QR payload is NOT shown
// (it is not useful for normal admin operations); payment QR metadata is.
// Credentials/configuration are never rendered.

import type { PaymentDetail } from "@/lib/services/payment";
import type { PaymentStatus } from "@/app/generated/prisma/enums";
import { formatPrice, formatShortDateTime } from "@/lib/format";
import { num, label } from "./styles";

// Restrained per-status pill, mirroring the storefront badge palette so the
// admin console stays consistent without reusing the OrderStatus-typed badge.
const STATUS_META: Record<PaymentStatus, { text: string; className: string }> = {
  PENDING: { text: "Pending", className: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" },
  PAID: { text: "Paid", className: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300" },
  EXPIRED: { text: "Expired", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  FAILED: { text: "Failed", className: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300" },
  CANCELLED: { text: "Cancelled", className: "bg-zinc-100 text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300" },
};

type Field = { label: string; value: string };

export function PaymentInfoPanel({ payment }: { payment: PaymentDetail | null }) {
  const status = payment ? (STATUS_META[payment.status] ?? STATUS_META.PENDING) : null;

  const fields: Field[] = payment
    ? [
        { label: "Amount", value: formatPrice(payment.amount) },
        { label: "Currency", value: payment.currency },
        { label: "Payment QR expiry", value: payment.expiresAt ? formatShortDateTime(payment.expiresAt) : "—" },
        { label: "Created", value: formatShortDateTime(payment.createdAt) },
        ...(payment.verifiedAt ? [{ label: "Verified at", value: formatShortDateTime(payment.verifiedAt) }] : []),
        ...(payment.transactionHash ? [{ label: "Transaction hash", value: payment.transactionHash }] : []),
        ...(payment.qrMd5 ? [{ label: "QR MD5", value: payment.qrMd5 }] : []),
      ]
    : [];

  return (
    <section className="mt-6 rounded-md border border-zinc-200 dark:border-zinc-800">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
          Payment
        </h2>
        {status ? (
          <span aria-label={`Payment status ${payment!.status.toLowerCase()}`} className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-mono text-xs font-medium ${status.className}`}>
            {status.text}
          </span>
        ) : (
          <span className="font-mono text-xs text-zinc-400 dark:text-zinc-500">No payment record</span>
        )}
      </div>

      {fields.length === 0 ? (
        <p className="px-4 py-4 font-mono text-sm text-zinc-500 dark:text-zinc-400">No payment record.</p>
      ) : (
        <dl className="grid grid-cols-1 gap-x-8 gap-y-4 px-4 py-4 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label} className="min-w-0">
              <dt className={label}>{field.label}</dt>
              <dd className={`${num} mt-1 break-all font-mono text-sm text-foreground`}>{field.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}