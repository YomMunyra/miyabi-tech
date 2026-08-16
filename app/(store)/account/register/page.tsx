import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "./register-form";
import { eyebrow } from "@/components/store/styles";

export const metadata: Metadata = {
  title: "Create an account — Miyabi Tech",
};

export default function RegisterPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-16">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className={eyebrow}>Account</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Create an account</h1>
      </div>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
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