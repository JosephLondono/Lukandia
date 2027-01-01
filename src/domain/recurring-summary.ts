import { type Month, monthOf } from "./dates";
import { groupKey, uniqueGroups } from "./groups";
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

  const names = uniqueGroups(
    active.flatMap((item) => item.expense.groupName ?? []),
  );
  const groups = [...names, null]
    .map((name) => {
      const items = active.filter((item) => inGroup(item.expense, name));
      return { name, total: sum(items.map((item) => item.amount)), items };
    })
    .filter((group) => group.items.length > 0);
  return { total: sum(groups.map((g) => g.total)), groups, upcoming, ended };
}

function inGroup({ groupName }: Recurring, name: string | null): boolean {
  if (groupName === null || name === null) return groupName === name;
  return groupKey(groupName) === groupKey(name);
}
