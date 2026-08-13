import type { Metadata } from "next";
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
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Product, category, order and inventory management arrives in later phases.
      </p>

      <div className="mt-8">
        <LogoutButton />
      </div>
    </main>
  );
}
