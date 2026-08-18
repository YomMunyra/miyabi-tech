"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Sign-out button used on the protected account/admin pages.
//
// Logout is a state-changing request, so it sends the CSRF token like any
// other /api mutation. The button stays disabled until the token is ready.
export function LogoutButton() {
  const router = useRouter();
  const [csrfToken, setCsrfToken] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  async function handleLogout() {
    if (!csrfToken || pending) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/logout", {
        method: "POST",
        headers: { "X-CSRF-Token": csrfToken },
      });
      if (res.ok) {
        router.push("/account/login");
        router.refresh();
        return;
      }
    } catch {
      // Fall through to the error state below.
    }
    setError("Unable to sign out. Please try again.");
    setPending(false);
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={handleLogout}
        disabled={pending || !csrfToken}
        className="rounded-md border border-zinc-300 px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide transition-colors hover:border-steel-600 hover:text-steel-700 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:hover:border-steel-400 dark:hover:text-steel-400 dark:focus-visible:outline-steel-400"
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {error && (
        <p role="alert" className="font-mono text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
