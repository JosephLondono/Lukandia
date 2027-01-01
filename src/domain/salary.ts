import { dayOf, type IsoDate, type Month, monthOf } from "./dates";
import { assertMoney, type Money, sum } from "./money";

export type SalaryRate = { monthlyAmount: Money; effectiveFrom: IsoDate };

const DAYS_PER_MONTH = 30;

export type SalaryPeriod = { days: number; monthlyAmount: Money };

/**
 * Días de un mes que se pagan con cada salario, con meses de 30: un cambio el
 * día 11 son 10 días del salario anterior y 20 del nuevo.
 */
export function salaryPeriods(
  rates: readonly SalaryRate[],
  month: Month,
): SalaryPeriod[] {
  const periods: SalaryPeriod[] = [];
  let current = 0;
  let paidDays = 0;
  const addUntil = (day: number) => {
    if (day > paidDays && current > 0) {
      periods.push({ days: day - paidDays, monthlyAmount: current });
    }
    paidDays = day;
  };

  for (const { monthlyAmount, effectiveFrom } of byDate(rates)) {
    assertMoney(monthlyAmount);
    const rateMonth = monthOf(effectiveFrom);
    if (rateMonth > month) break;
    if (rateMonth === month) {
      addUntil(Math.min(dayOf(effectiveFrom) - 1, DAYS_PER_MONTH));
    }
    current = monthlyAmount;
  }
  addUntil(DAYS_PER_MONTH);
  return periods;
}

/** Salario de un mes. Si cambia a mitad de mes, se paga por días. */
export function salaryForMonth(
  rates: readonly SalaryRate[],
  month: Month,
): Money {
  const total = sum(
    salaryPeriods(rates, month).map((p) => p.days * p.monthlyAmount),
  );
  return Math.round(total / DAYS_PER_MONTH);
}

/** El salario vigente en una fecha, o `null` si todavía no hay. */
export function rateOn<T extends SalaryRate>(
  rates: readonly T[],
  date: IsoDate,
): T | null {
  return byDate(rates).findLast((rate) => rate.effectiveFrom <= date) ?? null;
}

/** Cómo quedan los salarios al agregar uno. La misma fecha lo reemplaza. */
export function withRate(
  rates: readonly SalaryRate[],
  added: SalaryRate,
): SalaryRate[] {
  return byDate([
    ...rates.filter((rate) => rate.effectiveFrom !== added.effectiveFrom),
    added,
  ]);
}

function byDate<T extends SalaryRate>(rates: readonly T[]): T[] {
  return rates.toSorted((a, b) =>
    a.effectiveFrom.localeCompare(b.effectiveFrom),
  );
}
