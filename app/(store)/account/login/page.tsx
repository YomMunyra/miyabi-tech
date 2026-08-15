import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in — Miyabi Tech",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Account</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Sign in</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        Sign in to manage your account and orders.
      </p>

      <LoginForm next={next} />

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        No account yet?{" "}
        <Link href="/account/register" className="font-medium text-steel-700 underline underline-offset-4 dark:text-steel-400">
          Create one
        </Link>
      </p>
    </main>
  );
}
