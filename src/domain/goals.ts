import { amountOf, type Movement } from "./balance";
import { addMonths, type Month } from "./dates";
import { assertMoney, type Money, split, sum } from "./money";

/** Un abono a una meta. `id` es `null` si todavía no se ha guardado. */
export type Installment = Movement & { id: string | null };

/** Qué hacer con lo que faltó al pagar menos de lo planeado. */
export type ShortfallStrategy = "new-month" | "next" | "spread";

export type GoalProgress = {
  paid: Money;
  pending: Money;
  remaining: number;
  /** Lo que falta por planear. Negativo si se planeó de más. */
  unplanned: number;
};

export function goalProgress(
  target: Money,
  installments: readonly Installment[],
): GoalProgress {
  assertMoney(target);
  const paid = sum(installments.filter(isPaid).map(amountOf));
  const pending = sum(installments.filter(isPending).map(amountOf));
  return {
    paid,
    pending,
    remaining: target - paid,
    unplanned: target - paid - pending,
  };
}

export function planInstallments(
  total: Money,
  firstMonth: Month,
  months: number,
): Installment[] {
  if (total < months) {
    throw new RangeError("El total no alcanza para esa cantidad de meses");
  }
  return split(total, months).map((amount, i) =>
    newInstallment(addMonths(firstMonth, i), amount),
  );
}

/**
 * Paga un abono y reacomoda los pendientes para que la suma no cambie. Si se
 * paga de menos, `strategy` decide a dónde va lo que faltó. Si se paga de más,
 * se descuenta de los últimos abonos, y desaparecen los que queden en cero.
 */
export function payInstallment(
  installments: readonly Installment[],
  id: string,
  amount: Money,
  strategy: ShortfallStrategy = "new-month",
): Installment[] {
  assertMoney(amount);
  if (amount === 0) {
    throw new RangeError("Un pago en cero no es un pago: aplaza el abono");
  }
  const target = findPending(installments, id);
  const others = installments.filter((item) => item !== target);
  const paid = { ...target, actualAmount: amount };
  const difference = target.plannedAmount - amount;

  if (difference < 0) {
    return byMonth([paid, ...reduceFromLast(others, -difference)]);
  }
  if (difference === 0) return byMonth([paid, ...others]);
  return byMonth(addShortfall([paid, ...others], paid, difference, strategy));
}

/** Mueve un abono completo al mes siguiente al último del plan. */
export function postponeInstallment(
  installments: readonly Installment[],
  id: string,
): Installment[] {
  const target = findPending(installments, id);
  const month = addMonths(lastMonth(installments), 1);
  return byMonth(
    installments.map((item) => (item === target ? { ...item, month } : item)),
  );
}

function addShortfall(
  installments: Installment[],
  paid: Installment,
  shortfall: Money,
  strategy: ShortfallStrategy,
): Installment[] {
  const following = byMonth(
    installments.filter((i) => isPending(i) && i.month > paid.month),
  );
  if (strategy === "new-month" || following.length === 0) {
    const month = addMonths(lastMonth(installments), 1);
    return [...installments, newInstallment(month, shortfall)];
  }
  const receivers = strategy === "next" ? following.slice(0, 1) : following;
  const parts = split(shortfall, receivers.length);
  return installments.map((item) => {
    const index = receivers.indexOf(item);
    return index === -1
      ? item
      : { ...item, plannedAmount: item.plannedAmount + parts[index] };
  });
}

function reduceFromLast(
  installments: Installment[],
  excess: Money,
): Installment[] {
  let left = excess;
  const result: Installment[] = [];
  for (const item of byMonth(installments).reverse()) {
    if (!isPending(item)) {
      result.push(item);
      continue;
    }
    const discount = Math.min(left, item.plannedAmount);
    left -= discount;
    if (item.plannedAmount > discount) {
      result.push({ ...item, plannedAmount: item.plannedAmount - discount });
    }
  }
  if (left > 0) throw new RangeError("El pago supera lo que falta de la meta");
  return result;
}

function findPending(
  installments: readonly Installment[],
  id: string,
): Installment {
  const found = installments.find((item) => item.id === id);
  if (!found) throw new Error(`No existe el abono ${id}`);
  if (isPaid(found)) throw new Error(`El abono ${id} ya está pagado`);
  return found;
}

function newInstallment(month: Month, plannedAmount: Money): Installment {
  return { id: null, month, plannedAmount, actualAmount: null };
}

function lastMonth(installments: readonly Installment[]): Month {
  return installments.reduce((max, i) => (i.month > max ? i.month : max), "");
}

function byMonth(installments: readonly Installment[]): Installment[] {
  return installments.toSorted((a, b) => a.month.localeCompare(b.month));
}

function isPaid(item: Installment): boolean {
  return item.actualAmount !== null;
}

function isPending(item: Installment): boolean {
  return item.actualAmount === null;
}
