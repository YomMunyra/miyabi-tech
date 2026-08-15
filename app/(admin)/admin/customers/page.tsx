import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/errors";
import { listCustomers } from "@/lib/services/admin-customers";
import { formatPrice, formatShortDate } from "@/lib/format";
import { EmptyState } from "@/components/store/EmptyState";
import { AdminTable, tableBody, tableCell, tableHeader, tableRow } from "@/components/admin/AdminTable";
import { num } from "@/components/admin/styles";

export const metadata: Metadata = {
  title: "Customers — Admin",
};

function roleBadge(role: string) {
  return (
    <span
      className={`mt-1 inline-flex rounded-full px-2 py-0.5 font-mono text-xs font-medium ${
        role === "ADMIN"
          ? "bg-steel-700 text-white dark:bg-steel-400 dark:text-steel-950"
          : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      }`}
    >
      {role === "ADMIN" ? "ADMIN" : "CUSTOMER"}
    </span>
  );
}

export default async function AdminCustomersPage() {
  // Server-side authorization (defense in depth — the proxy already gates
  // /admin, but the page re-checks the session + role from the database).
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof ForbiddenError) redirect("/account");
    if (error instanceof UnauthorizedError) redirect("/account/login");
    throw error;
  }

  const customers = await listCustomers();

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <p className="font-mono text-xs uppercase tracking-wide text-steel-700 dark:text-steel-400">Users</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">Customers</h1>
      </div>
      {customers.length === 0 ? (
        <div className="mt-4">
          <EmptyState compact title="No customers yet" />
        </div>
      ) : (
        <AdminTable>
          <thead className={tableHeader}>
            <tr>
              <th scope="col" className={tableCell}>Customer</th>
              <th scope="col" className={`${tableCell} text-right`}>Orders</th>
              <th scope="col" className={`${tableCell} text-right`}>Spent</th>
              <th scope="col" className={tableCell}>Joined</th>
            </tr>
          </thead>
          <tbody className={tableBody}>
            {customers.map((customer) => (
              <tr key={customer.id} className={tableRow}>
                <td className={tableCell}>
                  <span className="font-medium text-foreground">{customer.name}</span>
                  <span className="block font-mono text-xs text-zinc-500 dark:text-zinc-400">{customer.email}</span>
                  {roleBadge(customer.role)}
                </td>
                <td className={`${tableCell} text-right font-mono text-zinc-600 dark:text-zinc-400 ${num}`}>
                  {customer.orderCount}
                </td>
                <td className={`${tableCell} text-right`}>
                  <span className={`font-mono ${num} font-medium text-foreground`}>{formatPrice(customer.totalSpent)}</span>
                </td>
                <td className={`${tableCell} font-mono text-xs text-zinc-500 dark:text-zinc-400`}>
                  {formatShortDate(customer.createdAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </AdminTable>
      )}
    </div>
  );
}