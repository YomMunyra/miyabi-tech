"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { OrderStatus } from "@/app/generated/prisma/enums";
import { StatusBadge } from "@/components/store/StatusBadge";

// Client-side order status manager for the admin order detail page.
//
// Renders the current status badge plus buttons for the documented next
// transitions (passed from the server, which derives them from the workflow —
// the client never hardcodes them). Every update PATCHes the admin API with
// the CSRF token; the server persists before the UI updates. The server's
// response supplies the new status and the next allowed transitions, so the
// UI can never drift from the workflow.

const buttonPrimary =
  "rounded-md bg-steel-700 px-3 py-1.5 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400";

export function OrderStatusManager({
  orderNumber,
  initialStatus,
  initialAllowed,
}: {
  orderNumber: string;
  initialStatus: OrderStatus;
  initialAllowed: OrderStatus[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<OrderStatus>(initialStatus);
  const [allowed, setAllowed] = useState<OrderStatus[]>(initialAllowed);
  const [csrfToken, setCsrfToken] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setCsrfToken(data.csrfToken ?? "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUpdate(next: OrderStatus) {
    setPending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ status: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Request failed.");
        setPending(false);
        return;
      }
      setStatus(data.order?.status ?? next);
      setAllowed(data.allowed ?? []);
      router.refresh();
      setPending(false);
    } catch {
      setError("Could not reach the server. Please try again.");
      setPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={status} />
        {error && (
          <span role="alert" className="text-sm text-red-600 dark:text-red-400">
            {error}
          </span>
        )}
      </div>
      {allowed.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs uppercase tracking-wide text-zinc-500 dark:text-zinc-400">Update status:</span>
          {allowed.map((next) => (
            <button key={next} type="button" onClick={() => handleUpdate(next)} disabled={pending || !csrfToken} className={buttonPrimary}>
              {next === "CANCELLED" ? "Cancel order" : `Mark ${next.toLowerCase()}`}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
