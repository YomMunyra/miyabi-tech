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
    const res = await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "X-CSRF-Token": csrfToken },
    });
    if (res.ok) {
      router.push("/account/login");
      router.refresh();
    } else {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending || !csrfToken}
      className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium transition-colors hover:border-zinc-500 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:focus-visible:outline-zinc-300"
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
