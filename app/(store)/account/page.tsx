import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { LogoutButton } from "@/components/auth/logout-button";

export const metadata: Metadata = {
  title: "Your account — Miyabi Tech",
};

export default async function AccountPage() {
  // Server-side authorization (defense in depth — the proxy already gates
  // /account, but the page re-checks and never trusts the boundary alone).
  let user;
  try {
    user = await requireUser();
  } catch (error) {
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">Your account</h1>

      <dl className="mt-8 grid grid-cols-1 gap-4 rounded-md border border-zinc-200 p-6 sm:grid-cols-2 dark:border-zinc-800">
        <div>
          <dt className="font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400">Name</dt>
          <dd className="mt-1 text-sm">{user.name}</dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400">Email</dt>
          <dd className="mt-1 text-sm">{user.email}</dd>
        </div>
        <div>
          <dt className="font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400">Role</dt>
          <dd className="mt-1 font-mono text-sm">{user.role}</dd>
        </div>
      </dl>

      {user.role === "ADMIN" && (
        <p className="mt-6 text-sm">
          <Link href="/admin" className="font-medium text-foreground underline underline-offset-4">
            Go to the admin area
          </Link>
        </p>
      )}

      <div className="mt-6 rounded-md border border-zinc-200 p-5 dark:border-zinc-800">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
          Orders
        </h2>
        <Link href="/account/orders" className="mt-2 inline-block text-sm font-medium text-foreground underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
          View your order history
        </Link>
      </div>

      <div className="mt-8">
        <LogoutButton />
      </div>
    </main>
  );
}
