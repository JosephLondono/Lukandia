import type { ReactNode } from "react";
import type { loadSettingsPage } from "@/data/pages";
import { ExpensesSection } from "./expenses-section";
import { SalarySection } from "./salary-section";

export function SettingsHeader() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
      <p className="mt-1 text-muted">Lo que se repite cada mes.</p>
    </>
  );
}

export function SettingsScreen({
  rates,
  savedMonths,
  recurring,
  today,
  children,
}: Awaited<ReturnType<typeof loadSettingsPage>> & {
  /** La cuenta, que es distinta en la demo. */
  children: ReactNode;
}) {
  return (
    <div className="mt-8 flex flex-col gap-12">
      <SalarySection rates={rates} savedMonths={savedMonths} today={today} />
      <ExpensesSection recurring={recurring} today={today} />
      {children}
    </div>
  );
}
