// Shared storefront section header: mono eyebrow, an <h2> title and an
// optional "View all" link, closed with a hairline rule. Every home-page
// section uses it so the page reads as one catalog composition.

import Link from "next/link";
import { eyebrow, sectionLink } from "./styles";

export function SectionHeading({
  label,
  title,
  href,
  linkLabel = "View all",
}: {
  label: string;
  title: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="flex items-end justify-between gap-4 border-b border-zinc-200 pb-3 dark:border-zinc-800">
      <div>
        <p className={eyebrow}>{label}</p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight text-foreground">{title}</h2>
      </div>
      {href && (
        <Link href={href} className={sectionLink}>
          {linkLabel}
        </Link>
      )}
    </div>
  );
}