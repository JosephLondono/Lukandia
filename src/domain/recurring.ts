import type { Movement } from "./balance";
import { type IsoDate, type Month, monthOf } from "./dates";
import type { Money } from "./money";

export type RecurringExpense = {
  startsOn: IsoDate;
  endsOn: IsoDate | null;
  amounts: readonly { amount: Money; effectiveFrom: IsoDate }[];
};

/**
 * Valor de un gasto fijo en un mes, o `null` si ese mes no aplica. Un valor
 * nuevo rige desde el mes completo de su fecha.
 */
export function recurringAmountForMonth(
  expense: RecurringExpense,
  month: Month,
): Money | null {
  if (month < monthOf(expense.startsOn)) return null;
  if (expense.endsOn && month > monthOf(expense.endsOn)) return null;
  const inForce = expense.amounts
    .filter(({ effectiveFrom }) => monthOf(effectiveFrom) <= month)
    .toSorted((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom))
    .at(-1);
  return inForce?.amount ?? null;
}

/** Actualiza el valor de los meses pendientes. Lo ya pagado no cambia. */
export function repricePending<T extends Movement>(
  entries: readonly T[],
  expense: RecurringExpense,
): T[] {
  return entries.map((entry) => {
    if (entry.actualAmount !== null) return entry;
    const amount = recurringAmountForMonth(expense, entry.month);
    return amount === null ? entry : { ...entry, plannedAmount: amount };
  });
}
