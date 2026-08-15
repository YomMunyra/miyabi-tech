"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Client-side registration form.
//
// Flow: fetch a CSRF token on mount, then POST to /api/auth/register with the
// token in the `X-CSRF-Token` header. A successful response both creates the
// account (always CUSTOMER) and signs the user in, so we navigate straight to
// the account area.
export function RegisterForm() {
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
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrfToken,
        },
        body: JSON.stringify({
          name: formData.get("name"),
          email: formData.get("email"),
          password: formData.get("password"),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Registration failed. Please try again.");
        setPending(false);
        return;
      }

      router.push("/account");
      router.refresh();
    } catch {
      setError("Could not reach the server. Please try again.");
      setPending(false);
    }
  }

  const labelClass = "font-mono text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400";
  const inputClass =
    "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm focus:border-steel-600 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-steel-400 dark:focus-visible:outline-steel-400";

  return (
    <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4" noValidate>
      <div className="flex flex-col gap-1">
        <label htmlFor="name" className={labelClass}>
          Name
        </label>
        <input
          id="name"
          name="name"
          type="text"
          autoComplete="name"
          required
          minLength={2}
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="email" className={labelClass}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className={inputClass}
        />
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="password" className={labelClass}>
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          className={inputClass}
        />
        <p className="font-mono text-xs text-zinc-600 dark:text-zinc-400">
          At least 8 characters, including a letter and a number.
        </p>
      </div>

      {error && (
        <p role="alert" className="font-mono text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || !csrfToken}
        className="rounded-md bg-steel-700 px-4 py-2 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400"
      >
        {pending ? "Creating account…" : "Create account"}
      </button>
    </form>
  );
}
