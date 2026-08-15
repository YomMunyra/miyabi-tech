"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Client nav link that marks the current page with aria-current="page", so
// screen readers announce the active store section. Styling and behavior are
// passed straight through — this only adds accessibility semantics. The tiny
// client footprint keeps the rest of the header server-rendered.
export function ActiveStoreLink({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isCurrent = pathname === href;
  return (
    <Link href={href} className={className} aria-current={isCurrent ? "page" : undefined}>
      {children}
    </Link>
  );
}