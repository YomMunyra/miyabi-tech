import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { LogoutButton } from "@/components/auth/logout-button";

export const metadata: Metadata = {
  title: "Admin — Miyabi Tech",
};

export default async function AdminPage() {
  // Server-side authorization. The proxy gates /admin, but this page re-checks
  // the session AND the role from the database — hiding the nav link is not
  // enough, and middleware alone is never trusted.
  let user;
  try {
    user = await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-16">
      <h1 className="text-2xl font-semibold text-foreground">Admin area</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Signed in as {user.name} ({user.email}) with role {user.role}.
      </p>

      <div className="mt-6 grid max-w-md grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/admin/products"
          className="rounded-lg border border-zinc-200 p-4 transition-shadow hover:shadow-md dark:border-zinc-800"
        >
          <h2 className="font-medium text-foreground">Products</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Create, edit and delete products.</p>
        </Link>
        <Link
          href="/admin/categories"
          className="rounded-lg border border-zinc-200 p-4 transition-shadow hover:shadow-md dark:border-zinc-800"
        >
          <h2 className="font-medium text-foreground">Categories</h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">Manage the product catalog categories.</p>
        </Link>
      </div>

      <div className="mt-8">
        <LogoutButton />
      </div>
    </main>
  );
}
