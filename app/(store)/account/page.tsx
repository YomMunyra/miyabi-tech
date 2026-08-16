import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/errors";
import { LogoutButton } from "@/components/auth/logout-button";
import { eyebrow } from "@/components/store/styles";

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
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className={eyebrow}>Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Your account</h1>
      </div>

      <section aria-labelledby="account-info-heading" className="mt-8">
        <h2 id="account-info-heading" className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
          Account information
        </h2>
        <dl className="mt-3 divide-y divide-zinc-200 rounded-md border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <dt className="font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400">Name</dt>
            <dd className="text-sm font-medium text-foreground">{user.name}</dd>
          </div>
          <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <dt className="font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400">Email</dt>
            <dd className="break-all text-sm font-medium text-foreground">{user.email}</dd>
          </div>
          <div className="flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
            <dt className="font-mono text-xs font-medium uppercase tracking-wide text-steel-700 dark:text-steel-400">Role</dt>
            <dd className="font-mono text-sm">{user.role}</dd>
          </div>
        </dl>
      </section>

      {user.role === "ADMIN" && (
        <p className="mt-6 text-sm">
          <Link href="/admin" className="font-medium text-foreground underline underline-offset-4">
            Go to the admin area
          </Link>
        </p>
      )}

      <section aria-labelledby="orders-heading" className="mt-8">
        <h2 id="orders-heading" className="font-mono text-xs font-semibold uppercase tracking-wide text-steel-700 dark:text-steel-400">
          Orders
        </h2>
        <div className="mt-3 rounded-md border border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <Link href="/account/orders" className="inline-block text-sm font-medium text-foreground underline underline-offset-4 hover:text-steel-700 dark:hover:text-steel-400">
            View your order history
          </Link>
        </div>
      </section>

      <div className="mt-8">
        <LogoutButton />
      </div>
    </main>
  );
}