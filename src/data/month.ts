import type { Month } from "@/domain/dates";
import { type Finances, type MonthView, monthView } from "@/domain/month-view";
import { listEntries } from "./entries";
import { listIncomes, listSalaryRates } from "./incomes";
import { listRecurring } from "./recurring";
import type { Transaction } from "./run-as-user";

/** Lo que se repite, y lo guardado entre dos meses, ambos incluidos. */
export async function loadFinances(
  tx: Transaction,
  from: Month,
  to: Month,
): Promise<Finances> {
  return {
    salaryRates: await listSalaryRates(tx),
    incomes: await listIncomes(tx, from, to),
    recurring: await listRecurring(tx),
    entries: await listEntries(tx, from, to),
  };
}

/** Todo lo guardado. Son siempre las mismas consultas, sin importar los meses. */
export function loadAllFinances(tx: Transaction): Promise<Finances> {
  return loadFinances(tx, "2000-01-01", "2099-12-01");
}

export async function loadMonth(
  tx: Transaction,
  month: Month,
): Promise<MonthView> {
  return monthView(await loadFinances(tx, month, month), month);
}
