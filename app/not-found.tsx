import Link from "next/link";

// Root 404 — used for unmatched top-level routes (anything outside the
// (store) and (admin) groups). The store and admin groups provide their own
// styled not-found pages inside their layouts; this keeps the default brand
// language for everything else.
export default function RootNotFound() {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <p className="font-mono text-6xl font-bold text-steel-200 dark:text-zinc-800">404</p>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">Page not found</h1>
      <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
        The page you&apos;re looking for doesn&apos;t exist or may have moved.
      </p>
      <Link
        href="/"
        className="mt-6 rounded-md bg-steel-700 px-5 py-2.5 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-steel-800 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-600 dark:bg-steel-400 dark:text-steel-950 dark:hover:bg-steel-300 dark:focus-visible:outline-steel-400"
      >
        Back to home
      </Link>
    </div>
  );
}
