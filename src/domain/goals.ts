import { amountOf, type Movement } from "./balance";
import { addMonths, type Month } from "./dates";
import { assertMoney, type Money, split, sum } from "./money";
import { Rejected } from "./rejected";

/** Un abono a una meta. `id` es `null` si todavía no se ha guardado. */
export type Installment = Movement & { id: string | null };

/** Qué hacer con lo que faltó al pagar menos de lo planeado. */
export type ShortfallStrategy = "new-month" | "next" | "spread";

export type GoalKind = "debt" | "saving" | "purchase";
export type GoalStatus = "active" | "done" | "cancelled";

/** El plan más largo que se puede crear: diez años. */
export const MAX_INSTALLMENTS = 120;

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
  if (!Number.isInteger(months) || months < 1 || months > MAX_INSTALLMENTS) {
    throw new Rejected(`Elige entre 1 y ${MAX_INSTALLMENTS} meses.`);
  }
  if (total < months) {
    throw new Rejected("El total no alcanza para esa cantidad de meses.");
  }
  return split(total, months).map((amount, i) =>
    newInstallment(addMonths(firstMonth, i), amount),
  );
}

/** Abonos del mismo valor hasta completar el total; el último lleva el resto. */
export function planByAmount(
  total: Money,
  firstMonth: Month,
  perMonth: Money,
): Installment[] {
  assertMoney(total);
  if (total === 0 || perMonth === 0) {
    throw new Rejected("Escribe un monto mayor que cero.");
  }
  const months = Math.ceil(total / perMonth);
  if (months > MAX_INSTALLMENTS) {
    throw new Rejected("Con ese valor serían más de diez años. Sube el abono.");
  }
  return Array.from({ length: months }, (_, i) =>
    newInstallment(
      addMonths(firstMonth, i),
      Math.min(perMonth, total - perMonth * i),
    ),
  );
}

/**
 * Paga un abono y reacomoda los pendientes para que la suma no cambie. Si se
 * paga de menos, `strategy` decide a dónde va lo que faltó. Si se paga de más,
 * se descuenta de los últimos abonos, y desaparecen los que queden en cero.
 * Un mes nuevo nunca queda antes de `notBefore`.
 */
export function payInstallment(
  installments: readonly Installment[],
  id: string,
  amount: Money,
  strategy: ShortfallStrategy = "new-month",
  notBefore: Month = "",
): Installment[] {
  assertMoney(amount);
  if (amount === 0) {
    throw new Rejected("Si este mes no pagas, mueve el abono al final.");
  }
  const target = findPending(installments, id);
  const others = installments.filter((item) => item !== target);
  const paid = { ...target, actualAmount: amount };
  const difference = target.plannedAmount - amount;

  if (difference < 0) {
    return byMonth([paid, ...reduceFromLast(others, -difference)]);
  }
  if (difference === 0) return byMonth([paid, ...others]);
  return byMonth(
    addShortfall([paid, ...others], paid, difference, strategy, notBefore),
  );
}

/**
 * Cambia el valor de un abono que sigue pendiente. La diferencia se reacomoda
 * igual que al pagar más o menos.
 */
export function changeInstallment(
  installments: readonly Installment[],
  id: string,
  amount: Money,
  strategy: ShortfallStrategy = "new-month",
  notBefore: Month = "",
): Installment[] {
  return payInstallment(installments, id, amount, strategy, notBefore).map(
    (item) =>
      item.id === id
        ? { ...item, actualAmount: null, plannedAmount: amount }
        : item,
  );
}

/** Mueve un abono completo al mes siguiente al último del plan. */
export function postponeInstallment(
  installments: readonly Installment[],
  id: string,
  notBefore: Month = "",
): Installment[] {
  const target = findPending(installments, id);
  const month = nextMonth(installments, notBefore);
  return byMonth(
    installments.map((item) => (item === target ? { ...item, month } : item)),
  );
}

/**
 * Deja pendiente un abono pagado, con su valor planeado, y ajusta los demás
 * para que todo vuelva a sumar el total de la meta.
 */
export function undoInstallment(
  installments: readonly Installment[],
  id: string,
  total: Money,
  notBefore: Month = "",
): Installment[] {
  const target = installments.find((item) => item.id === id);
  if (!target) throw new Rejected("Ese abono ya no existe.");
  const undone = installments.map((item) =>
    item === target ? { ...item, actualAmount: null } : item,
  );
  const missing = goalProgress(total, undone).unplanned;
  if (missing <= 0) return byMonth(reduceFromLast(undone, -missing));

  // Se había pagado de más: vuelve al último abono, y lo demás a un mes nuevo.
  const last = byMonth(undone).findLast(isPending);
  const room = Math.max(target.plannedAmount - (last?.plannedAmount ?? 0), 0);
  const added = Math.min(room, missing);
  const result = undone.map((item) =>
    item === last
      ? { ...item, plannedAmount: item.plannedAmount + added }
      : item,
  );
  if (missing > added) {
    const month = nextMonth(result, notBefore);
    result.push(newInstallment(month, missing - added));
  }
  return byMonth(result);
}

/** Ajusta los abonos pendientes para que todo sume un total distinto. */
export function rebalance(
  installments: readonly Installment[],
  total: Money,
  strategy: "spread" | "new-month",
  notBefore: Month = "",
): Installment[] {
  const missing = goalProgress(total, installments).unplanned;
  if (missing < 0) return byMonth(reduceFromLast([...installments], -missing));
  if (missing === 0) return byMonth(installments);

  const receivers = byMonth(installments.filter(isPending));
  if (strategy === "new-month" || receivers.length === 0) {
    const month = nextMonth(installments, notBefore);
    return byMonth([...installments, newInstallment(month, missing)]);
  }
  return byMonth(addParts(installments, receivers, missing));
}

/** El mes del último abono pendiente, o `null` si no queda ninguno. */
export function lastPendingMonth(
  installments: readonly Installment[],
): Month | null {
  return byMonth(installments).findLast(isPending)?.month ?? null;
}

/**
 * Una deuda o un ahorro terminan solos al completarse. Una compra espera a que
 * se confirme que ya se compró.
 */
export function statusAfterPayment(
  kind: GoalKind,
  total: Money,
  installments: readonly Installment[],
): "active" | "done" {
  const isComplete = goalProgress(total, installments).remaining <= 0;
  return isComplete && kind !== "purchase" ? "done" : "active";
}

function addShortfall(
  installments: Installment[],
  paid: Installment,
  shortfall: Money,
  strategy: ShortfallStrategy,
  notBefore: Month,
): Installment[] {
  const following = byMonth(
    installments.filter((i) => isPending(i) && i.month > paid.month),
  );
  if (strategy === "new-month" || following.length === 0) {
    const month = nextMonth(installments, notBefore);
    return [...installments, newInstallment(month, shortfall)];
  }
  const receivers = strategy === "next" ? following.slice(0, 1) : following;
  return addParts(installments, receivers, shortfall);
}

/** Suma un monto, en partes iguales, a los abonos elegidos. */
function addParts(
  installments: readonly Installment[],
  receivers: readonly Installment[],
  amount: Money,
): Installment[] {
  const parts = split(amount, receivers.length);
  return installments.map((item) => {
    const index = receivers.indexOf(item);
    return index === -1
      ? item
      : { ...item, plannedAmount: item.plannedAmount + parts[index] };
  });
}

function reduceFromLast(
  installments: readonly Installment[],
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
  if (left > 0) throw new Rejected("Es más de lo que falta para completar.");
  return result;
}

function findPending(
  installments: readonly Installment[],
  id: string,
): Installment {
  const found = installments.find((item) => item.id === id);
  if (!found) throw new Rejected("Ese abono ya no existe.");
  if (isPaid(found)) throw new Rejected("Este abono ya está pagado.");
  return found;
}

function newInstallment(month: Month, plannedAmount: Money): Installment {
  return { id: null, month, plannedAmount, actualAmount: null };
}

/** El mes siguiente al último abono, sin quedar antes de `notBefore`. */
function nextMonth(
  installments: readonly Installment[],
  notBefore: Month,
): Month {
  const last = installments.reduce((m, i) => (i.month > m ? i.month : m), "");
  if (!last) return notBefore;
  const next = addMonths(last, 1);
  return next > notBefore ? next : notBefore;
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
