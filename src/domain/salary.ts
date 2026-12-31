import { dayOf, type IsoDate, type Month, monthOf } from "./dates";
import { assertMoney, type Money } from "./money";

export type SalaryRate = { monthlyAmount: Money; effectiveFrom: IsoDate };

const DAYS_PER_MONTH = 30;

/**
 * Salario de un mes. Si cambia a mitad de mes se paga por días, con meses de
 * 30: un cambio el día 11 son 10 días del salario anterior y 20 del nuevo.
 */
export function salaryForMonth(
  rates: readonly SalaryRate[],
  month: Month,
): Money {
  const sorted = rates.toSorted((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  );
  let current = 0;
  let paidDays = 0;
  let total = 0;

  for (const { monthlyAmount, effectiveFrom } of sorted) {
    assertMoney(monthlyAmount);
    const rateMonth = monthOf(effectiveFrom);
    if (rateMonth > month) break;
    if (rateMonth === month) {
      const daysBefore = Math.min(dayOf(effectiveFrom) - 1, DAYS_PER_MONTH);
      total += current * (daysBefore - paidDays);
      paidDays = daysBefore;
    }
    current = monthlyAmount;
  }
  total += current * (DAYS_PER_MONTH - paidDays);
  return Math.round(total / DAYS_PER_MONTH);
}
