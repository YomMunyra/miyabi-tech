import type { ReactNode } from "react";

// Shared admin table language (orders, customers, inventory). Deliberately
// thin: owns the hairline shell, the mono uppercase header and the cell/row
// chrome, and leaves row markup to each surface so the tables stay easy to
// read. Reuses the Precision Catalog steel/zinc tokens.

export const tableShell =
  "mt-4 overflow-x-auto rounded-md border border-zinc-200 dark:border-zinc-800";

export const tableHeader =
  "border-b border-zinc-200 bg-zinc-50 font-mono text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400";

export const tableBody = "divide-y divide-zinc-200 dark:divide-zinc-800";

export const tableCell = "px-4 py-3";

export const tableRow = "hover:bg-steel-50 dark:hover:bg-zinc-900/40";

export function AdminTable({
  minWidth = "720px",
  children,
}: {
  minWidth?: string;
  children: ReactNode;
}) {
  return (
    <div className={tableShell}>
      <table className="w-full text-left text-sm" style={{ minWidth }}>
        {children}
      </table>
    </div>
  );
}