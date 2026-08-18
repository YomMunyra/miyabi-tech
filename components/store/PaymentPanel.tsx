"use client";

// Customer KHQR payment panel (KHQR-D) — rendered on the order detail page
// while the order is PENDING, next to the existing order content.
//
// Responsibilities:
//   - generates/reuses the dynamic KHQR on mount (server derives everything,
//     so this component never sends amount/currency/status/md5),
//   - renders the QR locally (qrcode.react → SVG, fixed black-on-white for
//     scannability in both color schemes; accessible title + role="img"),
//   - shows the exact order total, a countdown to the server's expiresAt
//     (presentation ONLY — the server's clock is the authority),
//   - polls the verify endpoint at a conservative interval while pending and
//     stops on PAID / expired / unmount / hard error (single guarded loop),
//   - surfaces safe retry UX when verification is temporarily unavailable
//     (provider_error) without treating it as a failure,
//   - lets the customer request a fresh QR when the current one expires;
//     regeneration goes through the server (never creates a duplicate Payment,
//     never reuses an expired md5).

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { formatPrice } from "@/lib/format";
import type { PaymentDetail } from "@/lib/services/payment";
import { num, buttonGhost, buttonPrimary } from "./styles";

const VERIFY_INTERVAL_MS = 5_000;
const COUNTDOWN_TICK_MS = 1_000;

type Status =
  | { kind: "loading" } // generating the initial QR
  | { kind: "ready" } // QR shown; waiting/polling for payment
  | { kind: "paid" } // verified — payment confirmed
  | { kind: "expired" } // QR validity window passed
  | { kind: "provider_error" } // verification temporarily unavailable; retrying
  | { kind: "error"; message: string }; // hard failure (authz/rate-limit/network)

const statusLabel = {
  loading: "Preparing your payment…",
  ready: "Scan the QR with a participating banking app to pay.",
  paid: "Payment received.",
  expired: "This QR has expired.",
  provider_error: "Payment verification is temporarily unavailable. We will keep checking automatically.",
} as const;

function formatCountdown(msLeft: number): string {
  const total = Math.max(0, Math.floor(msLeft / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function PaymentPanel({
  orderNumber,
  total,
  initialPayment,
}: {
  orderNumber: string;
  total: string;
  initialPayment: PaymentDetail | null;
}) {
  const router = useRouter();
  const [csrfToken, setCsrfToken] = useState("");
  const [payment, setPayment] = useState<PaymentDetail | null>(initialPayment);
  const [status, setStatus] = useState<Status>(() =>
    initialPayment?.qrPayload ? { kind: "ready" } : { kind: "loading" },
  );
  const [now, setNow] = useState(() => Date.now());
  const inFlight = useRef(false);
  const mounted = useRef(true);

  // CSRF token for state-changing requests (same pattern as CartManager).
  useEffect(() => {
    let cancelled = false;
    fetch("/api/csrf")
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled) setCsrfToken(data.csrfToken ?? "");
      })
      .catch(() => {
        // Leave token empty; mutations surface the CSRF/network error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Generate the initial payment on mount when the page had none (the server
  // supplies the amount/currency/md5 — nothing is sent from the client).
  useEffect(() => {
    if (initialPayment?.qrPayload) return;
    if (!csrfToken) return;
    let cancelled = false;
    fetch(`/api/orders/${orderNumber}/payment`, {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok) {
          setStatus({ kind: "error", message: data.error ?? "Could not start your payment." });
          return;
        }
        setPayment(data.payment as PaymentDetail);
        setNow(Date.now());
        setStatus({ kind: "ready" });
      })
      .catch(() => {
        if (!cancelled) setStatus({ kind: "error", message: "Could not reach the server. Please try again." });
      });
    return () => {
      cancelled = true;
    };
  }, [initialPayment, csrfToken, orderNumber]);

  // Single polling loop while the payment is still pending. Stops on PAID,
  // expired, hard error, or unmount — and never runs twice concurrently.
  const verifyOnce = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const res = await fetch(`/api/orders/${orderNumber}/payment/verify`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      const data = await res.json().catch(() => ({}));
      if (!mounted.current) return;
      if (!res.ok) {
        setStatus({ kind: "error", message: data.error ?? "Could not verify the payment." });
        return;
      }
      const result = data.result as { verified: boolean; reason: string; payment: PaymentDetail | null };
      if (result.verified) {
        if (result.payment) setPayment(result.payment);
        setStatus({ kind: "paid" });
        router.refresh(); // order now PAID server-side → page re-renders
      } else if (result.reason === "expired") {
        if (result.payment) setPayment(result.payment);
        setStatus({ kind: "expired" });
      } else if (result.reason === "provider_error") {
        setStatus({ kind: "provider_error" });
      } else {
        setStatus({ kind: "ready" });
      }
    } catch {
      if (mounted.current) setStatus({ kind: "error", message: "Could not reach the server. Please try again." });
    } finally {
      inFlight.current = false;
    }
  }, [csrfToken, orderNumber, router]);

  // Presentational countdown only — the server's expiresAt is authoritative.
  const expiresAt = payment?.expiresAt ? new Date(payment.expiresAt).getTime() : null;
  const msLeft = expiresAt ? expiresAt - now : 0;
  const pending = payment?.status === "PENDING" && status.kind !== "paid" && status.kind !== "error";
  const countdownExpired = expiresAt !== null && now >= expiresAt;
  const showExpired = status.kind === "expired" || (pending && countdownExpired);
  // Polling needs the CSRF token too — a verify POST without one is a 403, and
  // treating that 403 as a terminal error would stop verification forever on a
  // still-pending order. Wait for the token before the first tick.
  const shouldPoll = Boolean(csrfToken) && pending && !countdownExpired;

  // Updates the visible countdown; flips the presentation to "expired" from
  // inside the tick (never in the effect body) once the window passes. The
  // server remains the authority — regenerate() still calls the API.
  useEffect(() => {
    if (!pending || expiresAt === null) return;
    const tick = () => {
      const latest = Date.now();
      setNow(latest);
      if (latest >= expiresAt) setStatus({ kind: "expired" });
    };
    const id = setInterval(tick, COUNTDOWN_TICK_MS);
    return () => clearInterval(id);
  }, [pending, expiresAt]);

  useEffect(() => {
    if (!shouldPoll) return;
    const loop = setInterval(() => void verifyOnce(), VERIFY_INTERVAL_MS);
    return () => clearInterval(loop);
  }, [shouldPoll, verifyOnce]);

  useEffect(() => {
    return () => {
      mounted.current = false;
    };
  }, []);

  async function regenerate() {
    setStatus({ kind: "loading" });
    try {
      const res = await fetch(`/api/orders/${orderNumber}/payment`, {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatus({ kind: "error", message: data.error ?? "Could not generate a new payment QR." });
        return;
      }
      setPayment(data.payment as PaymentDetail);
      setNow(Date.now());
      setStatus({ kind: "ready" });
    } catch {
      setStatus({ kind: "error", message: "Could not reach the server. Please try again." });
    }
  }

  return (
    <section
      aria-labelledby="payment-heading"
      className="mt-8 rounded-md border border-zinc-200 p-5 dark:border-zinc-800"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="payment-heading" className="font-mono text-xs font-semibold uppercase tracking-widest text-steel-700 dark:text-steel-400">
          Payment
        </h2>
        <p className={`${num} font-mono text-sm text-zinc-500 dark:text-zinc-400`}>
          Due <span className="font-semibold text-foreground">{formatPrice(total)}</span>
        </p>
      </div>

      {status.kind === "loading" && (
        <p role="status" className="mt-4 font-mono text-sm text-zinc-500 dark:text-zinc-400">
          {statusLabel.loading}
        </p>
      )}

      {status.kind === "error" && (
        <div className="mt-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 dark:border-red-900 dark:bg-red-950">
          <p role="alert" className="font-mono text-sm text-red-700 dark:text-red-300">
            {status.message}
          </p>
        </div>
      )}

      {payment?.qrPayload && status.kind !== "error" && (
        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start sm:gap-8">
          <div className="flex flex-col items-center gap-2">
            <div
              role="img"
              aria-label={`Bakong KHQR payment code for order ${orderNumber}, total ${formatPrice(total)}`}
              className="inline-block rounded-md border border-zinc-200 bg-white p-3 dark:border-zinc-800"
            >
              <QRCodeSVG
                value={payment.qrPayload}
                size={200}
                level="M"
                marginSize={4}
                fgColor="#18181b"
                bgColor="#ffffff"
                title={`Miyabi Tech KHQR payment for order ${orderNumber}`}
              />
            </div>
            <p role="timer" aria-live="polite" className={`${num} font-mono text-sm ${showExpired ? "text-red-600 dark:text-red-400" : "text-zinc-500 dark:text-zinc-400"}`}>
              {showExpired ? "Expired" : `Expires in ${formatCountdown(msLeft)}`}
            </p>
          </div>

          <div className="flex max-w-xs flex-col items-center gap-4 text-center sm:items-start sm:text-left">
            <p className="font-mono text-sm text-zinc-600 dark:text-zinc-400">
              {showExpired ? statusLabel.expired : statusLabel[status.kind]}
            </p>

            {showExpired && (
              <button type="button" onClick={() => void regenerate()} className={buttonPrimary}>
                Generate new QR
              </button>
            )}

            {status.kind === "provider_error" && (
              <button type="button" onClick={() => void verifyOnce()} className={buttonGhost}>
                Check again
              </button>
            )}

            {(status.kind === "ready" || status.kind === "provider_error") && (
              <p className="font-mono text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Open your banking app, choose QR scan and point it at the code to pay.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}