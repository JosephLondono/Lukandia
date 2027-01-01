import type { Month } from "@/domain/dates";
import { type MonthView, monthView } from "@/domain/month-view";
import { listEntries } from "./entries";
import { listIncomes, listSalaryRates } from "./incomes";
import { listRecurring } from "./recurring";
import type { Transaction } from "./run-as-user";

export async function loadMonth(
  tx: Transaction,
  month: Month,
): Promise<MonthView> {
  return monthView(
    {
      salaryRates: await listSalaryRates(tx),
      incomes: await listIncomes(tx, month),
      recurring: await listRecurring(tx),
      entries: await listEntries(tx, month),
    },
    month,
  );
}
