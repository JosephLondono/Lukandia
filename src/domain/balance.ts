import type { Month } from "./dates";
import { type Money, sum } from "./money";

/** Un ingreso o un gasto: vale lo real si ya ocurrió, y lo planeado si no. */
export type Movement = {
  month: Month;
  plannedAmount: Money;
  /** `null` mientras está pendiente. */
  actualAmount: Money | null;
};

export type MonthBalance = {
  month: Month;
  income: Money;
  expenses: Money;
  /** Puede ser negativo: se gastó más de lo que entró. */
  leftover: number;
};

export function amountOf(movement: Omit<Movement, "month">): Money {
  return movement.actualAmount ?? movement.plannedAmount;
}

export function monthBalance(
  month: Month,
  incomes: readonly Movement[],
  entries: readonly Movement[],
): MonthBalance {
  const totalOf = (movements: readonly Movement[]) =>
    sum(movements.filter((m) => m.month === month).map(amountOf));
  const income = totalOf(incomes);
  const expenses = totalOf(entries);
  return { month, income, expenses, leftover: income - expenses };
}

/** Suma de sobrantes. Es informativa: el sobrante no pasa al mes siguiente. */
export function accumulatedLeftover(balances: readonly MonthBalance[]): number {
  return sum(balances.map((balance) => balance.leftover));
}
