"use client";

// Storefront error boundary. Next.js 16 passes `retry` (renamed from `reset`).
// Catches uncaught exceptions in any (store) segment and offers a retry.

import { useEffect } from "react";

export default function StoreError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Log the error server-side / to the console for debugging.
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
        An unexpected error occurred while loading this page. Please try again.
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="mt-6 rounded-md bg-steel-700 px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400"
      >
        Try again
      </button>
    </div>
  );
}
