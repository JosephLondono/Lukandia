import { amountOf } from "./balance";
import { addMonths, type Month } from "./dates";
import type { Installment } from "./goals";
import { groupKey } from "./groups";
import { type Money, sum } from "./money";
import { firstMonth, monthsBetween } from "./month-overview";
import {
  type Entry,
  type Finances,
  type Income,
  type MonthView,
  monthView,
} from "./month-view";

export type PlanItem =
  | { type: "income"; income: Income }
  | { type: "entry"; entry: Entry };

/** Lo que hay de una fila en un mes. Casi siempre es un solo registro. */
export type PlanCell = { amount: Money; items: PlanItem[] };

export type PlanRow = { id: string; name: string; cells: PlanCell[] };

export type PlanSection = {
  kind: "income" | "fixed" | "goal" | "loose";
  rows: PlanRow[];
  totals: Money[];
};

export type PlanTable = {
  months: Month[];
  sections: PlanSection[];
  income: Money[];
  expenses: Money[];
  leftover: number[];
  /** `null` en los meses anteriores al primero con datos. */
  accumulated: (number | null)[];
};

const kinds = ["income", "fixed", "goal", "loose"] as const;

/** Varios meses lado a lado: una fila por ingreso, gasto fijo, meta o gasto. */
export function planTable(
  finances: Finances,
  goals: readonly { id: string; name: string }[],
  from: Month,
  count: number,
): PlanTable {
  const months = Array.from({ length: count }, (_, i) => addMonths(from, i));
  const views = months.map((month) => monthView(finances, month));
  const names = new Map(
    [...finances.recurring, ...goals].map((item) => [item.id, item.name]),
  );

  const sections = kinds.map((kind) => {
    const rows = new Map<string, PlanRow>();
    views.forEach((view, column) => {
      for (const item of itemsOf(view, kind)) {
        const { id, name } = rowOf(item);
        const row = rows.get(id) ?? {
          id,
          name: names.get(id) ?? name,
          cells: months.map((): PlanCell => ({ amount: 0, items: [] })),
        };
        rows.set(id, row);
        row.cells[column].items.push(item);
        row.cells[column].amount += countedAmount(item);
      }
    });
    const sorted = [...rows.values()].sort(compareRows);
    return {
      kind,
      rows: sorted,
      totals: months.map((_, i) => sum(sorted.map((r) => r.cells[i].amount))),
    };
  });

  return {
    months,
    sections,
    income: views.map((view) => view.income),
    expenses: views.map((view) => view.expenses),
    leftover: views.map((view) => view.leftover),
    accumulated: accumulate(finances, months, views),
  };
}

/** La tabla con una meta que todavía no existe. No cambia la original. */
export function withSimulation(
  table: PlanTable,
  plan: readonly Installment[],
): PlanTable & { simulated: Money[] } {
  const simulated = table.months.map((month) => plannedIn(plan, month));
  // Lo abonado antes del primer mes visible también baja el acumulado.
  let before = sum(
    plan
      .filter((item) => item.month < table.months[0])
      .map((item) => item.plannedAmount),
  );
  return {
    ...table,
    simulated,
    expenses: table.expenses.map((amount, i) => amount + simulated[i]),
    leftover: table.leftover.map((amount, i) => amount - simulated[i]),
    accumulated: table.accumulated.map((amount, i) => {
      before += simulated[i];
      return amount === null ? null : amount - before;
    }),
  };
}

/** Hasta dónde puede llegar un plan nuevo: empieza en diez años y dura diez. */
export const PLANNING_MONTHS = 240;

/** Sobrante de cada mes, para saber si alcanza un plan que aún no existe. */
export function leftoverByMonth(
  finances: Finances,
  from: Month,
  count: number,
): Record<Month, number> {
  const months = Array.from({ length: count }, (_, i) => addMonths(from, i));
  return Object.fromEntries(
    months.map((month) => [month, monthView(finances, month).leftover]),
  );
}

/** Los meses en los que un plan nuevo dejaría el sobrante en negativo. */
export function shortMonths(
  plan: readonly Installment[],
  leftovers: Record<Month, number>,
): Month[] {
  const months = [...new Set(plan.map((item) => item.month))].sort();
  return months.filter(
    (month) => month in leftovers && leftovers[month] < plannedIn(plan, month),
  );
}

function itemsOf(view: MonthView, kind: (typeof kinds)[number]): PlanItem[] {
  if (kind === "income") {
    return view.incomes.map((income) => ({ type: "income", income }));
  }
  return view.entries
    .filter((entry) => kindOf(entry) === kind)
    .map((entry) => ({ type: "entry", entry }));
}

function kindOf(entry: Entry): "fixed" | "goal" | "loose" {
  if (entry.recurringExpenseId) return "fixed";
  return entry.goalId ? "goal" : "loose";
}

/** Lo que no se repite comparte fila si se llama igual en otro mes. */
function rowOf(item: PlanItem): { id: string; name: string } {
  if (item.type === "income") {
    const { kind, name } = item.income;
    return { id: kind === "salary" ? SALARY : `extra:${groupKey(name)}`, name };
  }
  const { recurringExpenseId, goalId, name } = item.entry;
  return {
    id: recurringExpenseId ?? goalId ?? `loose:${groupKey(name)}`,
    name,
  };
}

const SALARY = "salary";

function compareRows(a: PlanRow, b: PlanRow): number {
  if (a.id === SALARY) return -1;
  if (b.id === SALARY) return 1;
  return a.name.localeCompare(b.name, "es");
}

function countedAmount(item: PlanItem): Money {
  if (item.type === "income") return amountOf(item.income);
  return item.entry.status === "skipped" ? 0 : amountOf(item.entry);
}

function plannedIn(plan: readonly Installment[], month: Month): Money {
  return sum(
    plan
      .filter((item) => item.month === month)
      .map((item) => item.plannedAmount),
  );
}

function accumulate(
  finances: Finances,
  months: readonly Month[],
  views: readonly MonthView[],
): (number | null)[] {
  const since = firstMonth(finances);
  if (since === null) return months.map(() => null);
  let total = sum(
    monthsBetween(since, addMonths(months[0], -1)).map(
      (month) => monthView(finances, month).leftover,
    ),
  );
  return views.map((view) => {
    if (view.month < since) return null;
    total += view.leftover;
    return total;
  });
}
