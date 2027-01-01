import { type Movement, monthBalance } from "./balance";
import type { IsoDate, Month } from "./dates";
import type { Money } from "./money";
import { type RecurringExpense, recurringAmountForMonth } from "./recurring";
import { type SalaryRate, salaryForMonth } from "./salary";

/** `id` es `null` cuando el valor se calculó y todavía no está guardado. */
export type Income = Movement & {
  id: string | null;
  kind: "salary" | "extra";
  name: string;
  status: "pending" | "received";
  receivedOn: IsoDate | null;
};

export type Entry = Movement & {
  id: string | null;
  name: string;
  status: "pending" | "paid" | "skipped";
  goalId: string | null;
  recurringExpenseId: string | null;
  dueOn: IsoDate | null;
  paidOn: IsoDate | null;
};

export type Recurring = RecurringExpense & {
  id: string;
  name: string;
  groupName: string | null;
};

/** Todo lo guardado que hace falta para ver un mes. */
export type Finances = {
  salaryRates: readonly SalaryRate[];
  incomes: readonly Income[];
  recurring: readonly Recurring[];
  entries: readonly Entry[];
};

export type MonthView = {
  month: Month;
  incomes: Income[];
  entries: Entry[];
  income: Money;
  expenses: Money;
  /** Si se recibe y se paga todo. Puede ser negativo. */
  leftover: number;
  /** Lo recibido menos lo pagado hasta ahora. Puede ser negativo. */
  available: number;
};

/**
 * Une lo guardado de un mes con lo que se repite. Si un mes ya tiene guardado
 * el salario o un gasto fijo, manda lo guardado: así lo pagado nunca cambia.
 */
export function monthView(finances: Finances, month: Month): MonthView {
  const incomes = finances.incomes.filter((item) => item.month === month);
  const entries = finances.entries.filter((item) => item.month === month);

  if (!incomes.some((income) => income.kind === "salary")) {
    const amount = salaryForMonth(finances.salaryRates, month);
    if (amount > 0) incomes.unshift(plannedSalary(month, amount));
  }

  const saved = new Set(entries.map((entry) => entry.recurringExpenseId));
  for (const expense of finances.recurring) {
    if (saved.has(expense.id)) continue;
    const amount = recurringAmountForMonth(expense, month);
    if (amount !== null) entries.push(plannedEntry(expense, month, amount));
  }

  const counted = entries.filter((entry) => entry.status !== "skipped");
  const received = incomes.filter((income) => income.status === "received");
  const paid = entries.filter((entry) => entry.status === "paid");
  return {
    ...monthBalance(month, incomes, counted),
    available: monthBalance(month, received, paid).leftover,
    incomes,
    entries,
  };
}

function plannedSalary(month: Month, plannedAmount: Money): Income {
  return {
    id: null,
    kind: "salary",
    name: "Salario",
    month,
    plannedAmount,
    actualAmount: null,
    status: "pending",
    receivedOn: null,
  };
}

function plannedEntry(
  expense: Recurring,
  month: Month,
  plannedAmount: Money,
): Entry {
  return {
    id: null,
    name: expense.name,
    month,
    plannedAmount,
    actualAmount: null,
    status: "pending",
    goalId: null,
    recurringExpenseId: expense.id,
    dueOn: null,
    paidOn: null,
  };
}

/** Identifica un ingreso dentro de su mes, esté guardado o solo calculado. */
export function incomeKey(income: Income): string {
  return income.kind === "salary" ? "salary" : (income.id ?? "");
}

/** Identifica un gasto dentro de su mes, esté guardado o solo calculado. */
export function entryKey(entry: Entry): string {
  return entry.recurringExpenseId ?? entry.id ?? "";
}
