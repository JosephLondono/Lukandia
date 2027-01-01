import { accumulatedLeftover, amountOf } from "./balance";
import { addMonths, type IsoDate, type Month, monthOf } from "./dates";
import { groupKey, uniqueGroups } from "./groups";
import { type Money, sum } from "./money";
import {
  type Entry,
  type Finances,
  type MonthView,
  monthView,
} from "./month-view";

export type MonthOverview = {
  view: MonthView;
  /** Suma de sobrantes desde el primer mes con datos, o `null` si es anterior. */
  accumulated: { since: Month; amount: number } | null;
  /** Otros meses ya pasados que tienen gastos sin pagar. */
  overdue: { month: Month; count: number }[];
};

export function monthOverview(
  finances: Finances,
  month: Month,
  currentMonth: Month,
): MonthOverview {
  const since = firstMonth(finances);
  const view = monthView(finances, month);
  if (since === null) return { view, accumulated: null, overdue: [] };

  const until = monthsBetween(since, month).map((m) => monthView(finances, m));
  const overdue = monthsBetween(since, addMonths(currentMonth, -1))
    .filter((past) => past !== month)
    .map((past) => ({ month: past, count: pendingIn(finances, past) }))
    .filter((past) => past.count > 0);
  return {
    view,
    accumulated:
      until.length > 0 ? { since, amount: accumulatedLeftover(until) } : null,
    overdue,
  };
}

/** Una línea de la lista: un gasto, o varios del mismo grupo. */
export type Line = {
  group: string | null;
  total: Money;
  entries: Entry[];
};

/**
 * Junta en una línea los gastos del mismo grupo. Primero lo que vence antes, y
 * al final lo que no tiene fecha, por nombre.
 */
export function toLines(
  entries: readonly Entry[],
  recurring: Finances["recurring"],
): Line[] {
  const groupOf = new Map(recurring.map((item) => [item.id, item.groupName]));
  const groupNameOf = (entry: Entry) =>
    groupOf.get(entry.recurringExpenseId ?? "") ?? null;
  const names = uniqueGroups(recurring.flatMap((e) => e.groupName ?? []));

  const lines: Line[] = [];
  for (const entry of entries.toSorted(compareEntries)) {
    const own = groupNameOf(entry);
    const group =
      own && (names.find((name) => groupKey(name) === groupKey(own)) ?? own);
    const line = group && lines.find((item) => item.group === group);
    if (line) line.entries.push(entry);
    else lines.push({ group, total: 0, entries: [entry] });
  }
  return lines.map((line) => ({
    ...line,
    // Un grupo con un solo gasto se muestra como ese gasto.
    group: line.entries.length > 1 ? line.group : null,
    total: sum(line.entries.map(amountOf)),
  }));
}

/** Pendiente después de su fecha o, si no tiene, después de su mes. */
export function isLate(entry: Entry, today: IsoDate): boolean {
  if (entry.status !== "pending") return false;
  return entry.dueOn ? entry.dueOn < today : entry.month < monthOf(today);
}

function compareEntries(a: Entry, b: Entry): number {
  const last = "9999";
  return (
    (a.dueOn ?? last).localeCompare(b.dueOn ?? last) ||
    a.name.localeCompare(b.name, "es")
  );
}

function pendingIn(finances: Finances, month: Month): number {
  const { entries } = monthView(finances, month);
  return entries.filter((entry) => entry.status === "pending").length;
}

/** El primer mes con algún dato, o `null` si no hay ninguno. */
export function firstMonth(finances: Finances): Month | null {
  const months = [
    ...finances.salaryRates.map((rate) => monthOf(rate.effectiveFrom)),
    ...finances.recurring.map((expense) => monthOf(expense.startsOn)),
    ...finances.incomes.map((income) => income.month),
    ...finances.entries.map((entry) => entry.month),
  ];
  return months.sort()[0] ?? null;
}

/** Del primero al último, ambos incluidos. Vacío si están al revés. */
export function monthsBetween(from: Month, to: Month): Month[] {
  const months: Month[] = [];
  for (let month = from; month <= to; month = addMonths(month, 1)) {
    months.push(month);
  }
  return months;
}
