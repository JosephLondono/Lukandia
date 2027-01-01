import { type Month, monthOf } from "./dates";
import { type Money, sum } from "./money";
import type { Recurring } from "./month-view";
import { recurringAmountForMonth } from "./recurring";

export type ActiveExpense<T> = { expense: T; amount: Money };

export type RecurringSummary<T> = {
  total: Money;
  /** Por nombre. Los que no tienen grupo van al final, con `name: null`. */
  groups: { name: string | null; total: Money; items: ActiveExpense<T>[] }[];
  upcoming: T[];
  ended: T[];
};

/** Los gastos fijos de un mes por grupo, y los que empiezan o ya terminaron. */
export function summarizeRecurring<T extends Recurring>(
  recurring: readonly T[],
  month: Month,
): RecurringSummary<T> {
  const active: ActiveExpense<T>[] = [];
  const upcoming: T[] = [];
  const ended: T[] = [];
  for (const expense of recurring) {
    const amount = recurringAmountForMonth(expense, month);
    if (amount !== null) active.push({ expense, amount });
    else if (monthOf(expense.startsOn) > month) upcoming.push(expense);
    else ended.push(expense);
  }

  const names = [...new Set(active.map((item) => item.expense.groupName))];
  const groups = names.toSorted(compareGroups).map((name) => {
    const items = active.filter((item) => item.expense.groupName === name);
    return { name, total: sum(items.map((item) => item.amount)), items };
  });
  return { total: sum(groups.map((g) => g.total)), groups, upcoming, ended };
}

function compareGroups(a: string | null, b: string | null): number {
  if (a === null) return b === null ? 0 : 1;
  return b === null ? -1 : a.localeCompare(b, "es");
}
