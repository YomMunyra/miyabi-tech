import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "./login-form";
import { eyebrow } from "@/components/store/styles";

export const metadata: Metadata = {
  title: "Sign in — Miyabi Tech",
};

// The `next` query parameter is attacker-controlled and must never send the
// browser to an external origin after login (open-redirect hardening). Only an
// internal absolute path (single leading slash, no protocol-relative `//` or
// backslash form) is passed through to the form; anything else is dropped.
function safeNext(value: string | undefined): string | undefined {
  if (!value) return undefined;
  if (!value.startsWith("/")) return undefined;
  if (value.startsWith("//") || value.startsWith("/\\")) return undefined;
  return value;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const redirectTo = safeNext(next);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className={eyebrow}>Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Welcome back</h1>
      </div>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Sign in to manage your account and orders.
      </p>

      <LoginForm next={redirectTo} />

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        No account yet?{" "}
        <Link href="/account/register" className="font-medium text-steel-700 underline underline-offset-4 dark:text-steel-400">
          Create one
        </Link>
      </p>
    </main>
  );
}