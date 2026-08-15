import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";

export const metadata: Metadata = {
  title: "Create an account — Miyabi Tech",
};

export default function RegisterPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Account</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Create an account</h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        New accounts are created as customers and are signed in automatically.
      </p>

      <RegisterForm />

      <p className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400">
        Already have an account?{" "}
        <Link href="/account/login" className="font-medium text-steel-700 underline underline-offset-4 dark:text-steel-400">
          Sign in
        </Link>
      </p>
    </main>
  );
}
