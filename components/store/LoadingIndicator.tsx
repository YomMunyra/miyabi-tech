// Minimal loading indicator used by the storefront loading.tsx fallbacks so
// navigation shows a small centered spinner instead of a large skeleton.

export function LoadingIndicator() {
  return (
    <div role="status" className="flex flex-1 items-center justify-center py-24">
      <span
        aria-hidden="true"
        className="h-6 w-6 animate-spin rounded-full border-2 border-zinc-200 border-t-steel-700 dark:border-zinc-800 dark:border-t-steel-400"
      />
      <span className="sr-only">Loading</span>
    </div>
  );
}
