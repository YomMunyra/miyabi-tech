"use client";

// Client-side checkout form.
//
// Collects the shipping address and POSTs it to /api/checkout with the CSRF
// token. The server re-validates the address, the cart and all stock, computes
// every total itself, and returns the created order. On success we navigate to
// the order confirmation page. A 401 (expired session) sends the user back to
// login with a `next` parameter.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400";

export function CheckoutForm() {
  const router = useRouter();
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
      .catch(() => {
        // Leave the token empty; submit will surface the CSRF error.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const payload = {
      recipient: formData.get("recipient"),
      line1: formData.get("line1"),
      line2: formData.get("line2") || undefined,
      city: formData.get("city"),
      postalCode: formData.get("postalCode"),
      country: formData.get("country"),
      phone: formData.get("phone") || undefined,
    };

    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        router.push("/account/login?next=/checkout");
        router.refresh();
        return;
      }
      if (!res.ok) {
        setError(data.error ?? "Could not place your order. Please try again.");
        setPending(false);
        return;
      }

      // Order created — go to the confirmation view.
      router.push(`/account/orders/${data.order.orderNumber}?confirmed=1`);
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
      setPending(false);
    }
  }

  const labelClass = "font-mono text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400";

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
      <fieldset>
        <legend className="font-mono text-sm font-semibold uppercase tracking-wide text-foreground">
          Shipping address
        </legend>

        <div className="mt-3 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="recipient" className={labelClass}>
              Recipient name
            </label>
            <input id="recipient" name="recipient" type="text" autoComplete="name" required minLength={2} className={inputClass} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="line1" className={labelClass}>
              Address line 1
            </label>
            <input id="line1" name="line1" type="text" autoComplete="address-line1" required minLength={3} className={inputClass} />
          </div>

          <div className="flex flex-col gap-1">
            <label htmlFor="line2" className={labelClass}>
              Address line 2 <span className="text-zinc-400">(optional)</span>
            </label>
            <input id="line2" name="line2" type="text" autoComplete="address-line2" className={inputClass} />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="city" className={labelClass}>
                City
              </label>
              <input id="city" name="city" type="text" autoComplete="address-level2" required minLength={2} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="postalCode" className={labelClass}>
                Postal code
              </label>
              <input id="postalCode" name="postalCode" type="text" autoComplete="postal-code" required minLength={2} className={inputClass} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1">
              <label htmlFor="country" className={labelClass}>
                Country
              </label>
              <input id="country" name="country" type="text" autoComplete="country-name" required minLength={2} className={inputClass} />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="phone" className={labelClass}>
                Phone <span className="text-zinc-400">(optional)</span>
              </label>
              <input id="phone" name="phone" type="tel" autoComplete="tel" className={inputClass} />
            </div>
          </div>
        </div>
      </fieldset>

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !csrfToken}
        className="rounded-md bg-steel-700 px-6 py-3 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400"
      >
        {pending ? "Placing order…" : "Place order"}
      </button>

      <p className="font-mono text-xs text-zinc-400 dark:text-zinc-500">
        No payment is processed in this demo — placing the order confirms it for shipping.
      </p>
    </form>
  );
}
