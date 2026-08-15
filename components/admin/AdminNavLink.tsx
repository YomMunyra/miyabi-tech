"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Admin operations nav link. Marks the current section with the steel accent
// and aria-current="page" for screen readers. Detail pages share their parent
// section prefix (/admin/orders/[orderNumber] keeps Orders active), while the
// dashboard matches only the exact /admin path.

export function AdminNavLink({ href, label }: { href: string; label: string }) {
  const pathname = usePathname();
  const isCurrent =
    href === "/admin"
      ? pathname === href
      : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      aria-current={isCurrent ? "page" : undefined}
      className={`inline-flex items-center whitespace-nowrap rounded-sm px-2.5 py-1.5 font-mono text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-steel-400 ${
        isCurrent
          ? "bg-steel-400/10 font-medium text-steel-300"
          : "text-zinc-400 hover:bg-white/5 hover:text-zinc-200 dark:text-zinc-400 dark:hover:text-zinc-200"
      }`}
    >
      {label}
    </Link>
  );
}