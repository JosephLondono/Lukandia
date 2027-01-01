import { and, between, eq, getTableColumns, isNotNull, ne } from "drizzle-orm";
import type { IsoDate, Month } from "@/domain/dates";
import type { Money } from "@/domain/money";
import type { Entry } from "@/domain/month-view";
import { recurringAmountForMonth } from "@/domain/recurring";
import { Rejected } from "@/domain/rejected";
import { listRecurring, setRecurringAmount } from "./recurring";
import type { Transaction } from "./run-as-user";
import { entries } from "./schema";

const { userId: _, createdAt: __, ...columns } = getTableColumns(entries);

export type Payment = { amount: Money; on: IsoDate };

/** Gastos y abonos guardados entre dos meses, ambos incluidos. */
export function listEntries(
  tx: Transaction,
  from: Month,
  to: Month,
): Promise<Entry[]> {
  return tx
    .select(columns)
    .from(entries)
    .where(between(entries.month, from, to))
    .orderBy(entries.createdAt);
}

/** Un gasto suelto, ya pagado o pendiente. */
export async function createEntry(
  tx: Transaction,
  entry: {
    month: Month;
    name: string;
    amount: Money;
    dueOn: IsoDate | null;
    paidOn: IsoDate | null;
  },
): Promise<void> {
  const { amount, paidOn, ...rest } = entry;
  await tx.insert(entries).values({
    ...rest,
    plannedAmount: amount,
    ...(paidOn && { status: "paid", actualAmount: amount, paidOn }),
  });
}

/** Devuelve `false` si ya estaba pagado: dos toques no pagan dos veces. */
export async function payEntry(
  tx: Transaction,
  entry: Entry,
  { amount, on }: Payment,
): Promise<boolean> {
  const id = await ensureSaved(tx, entry);
  const updated = await tx
    .update(entries)
    .set({ status: "paid", actualAmount: amount, paidOn: on })
    .where(and(eq(entries.id, id), ne(entries.status, "paid")))
    .returning({ id: entries.id });
  return updated.length > 0;
}

/** Paga varios gastos a la vez, todo o nada. */
export async function payEntries(
  tx: Transaction,
  payments: readonly { entry: Entry; amount: Money }[],
  on: IsoDate,
): Promise<void> {
  for (const { entry, amount } of payments) {
    if (!(await payEntry(tx, entry, { amount, on }))) {
      throw new Rejected(`${entry.name} ya estaba pagado. Recarga la página.`);
    }
  }
}

/** Omite un gasto fijo solo en su mes. No toca uno ya pagado. */
export async function skipEntry(tx: Transaction, entry: Entry): Promise<void> {
  const id = await ensureSaved(tx, entry);
  await tx
    .update(entries)
    .set({ status: "skipped" })
    .where(and(eq(entries.id, id), ne(entries.status, "paid")));
}

/** Deja pendiente un gasto pagado u omitido, como estaba antes. */
export async function undoEntry(tx: Transaction, entry: Entry): Promise<void> {
  if (!entry.id) return;
  const planned = await calculatedAmount(tx, entry);
  if (
    entry.recurringExpenseId &&
    (planned ?? entry.plannedAmount) === entry.plannedAmount
  ) {
    // Sin cambios propios: vuelve a calcularse y sigue los cambios de precio.
    return deleteEntry(tx, entry);
  }
  await tx
    .update(entries)
    .set({ status: "pending", actualAmount: null, paidOn: null })
    .where(eq(entries.id, entry.id));
}

/** Corrige un pago: cuánto fue y cuándo. */
export async function correctPayment(
  tx: Transaction,
  entry: Entry,
  { amount, on, name = entry.name }: Payment & { name?: string },
): Promise<void> {
  if (!entry.id) return;
  await tx
    .update(entries)
    .set({ name, actualAmount: amount, paidOn: on })
    .where(and(eq(entries.id, entry.id), eq(entries.status, "paid")));
}

/** Corrige un gasto suelto que sigue pendiente. */
export async function correctPending(
  tx: Transaction,
  entry: Entry,
  changes: { name: string; amount: Money; dueOn: IsoDate | null },
): Promise<void> {
  if (!entry.id) return;
  await tx
    .update(entries)
    .set({
      name: changes.name,
      plannedAmount: changes.amount,
      dueOn: changes.dueOn,
    })
    .where(and(eq(entries.id, entry.id), eq(entries.status, "pending")));
}

/** Cambia el valor de un gasto fijo solo en su mes. */
export async function setMonthAmount(
  tx: Transaction,
  entry: Entry,
  amount: Money,
): Promise<void> {
  const isPending = eq(entries.status, "pending");
  if ((await calculatedAmount(tx, entry)) === amount) {
    // Sin cambio propio no hace falta guardarlo. Nunca borra un pago.
    if (!entry.id) return;
    await tx.delete(entries).where(and(eq(entries.id, entry.id), isPending));
    return;
  }
  const id = await ensureSaved(tx, entry);
  await tx
    .update(entries)
    .set({ plannedAmount: amount })
    .where(and(eq(entries.id, id), isPending));
}

/**
 * Cambia el valor de un gasto fijo desde un mes en adelante. Si ese mes tenía
 * un valor propio, lo reemplaza.
 */
export async function setAmountFrom(
  tx: Transaction,
  entry: Entry,
  amount: Money,
): Promise<void> {
  if (!entry.recurringExpenseId) throw new Error("No es un gasto fijo");
  const { recurringExpenseId, month } = entry;
  await setRecurringAmount(tx, recurringExpenseId, amount, month);
  await setMonthAmount(tx, entry, amount);
}

export async function deleteEntry(
  tx: Transaction,
  entry: Entry,
): Promise<void> {
  if (entry.id) await tx.delete(entries).where(eq(entries.id, entry.id));
}

/** Guarda un gasto fijo calculado. Si ya estaba guardado, usa ese registro. */
async function ensureSaved(tx: Transaction, entry: Entry): Promise<string> {
  if (entry.id) return entry.id;
  const { recurringExpenseId, month, name, plannedAmount } = entry;
  if (!recurringExpenseId) throw new Error("El gasto no está guardado");
  await tx
    .insert(entries)
    .values({ recurringExpenseId, month, name, plannedAmount })
    .onConflictDoNothing({
      target: [entries.recurringExpenseId, entries.month],
      where: isNotNull(entries.recurringExpenseId),
    });
  const [{ id }] = await tx
    .select({ id: entries.id })
    .from(entries)
    .where(
      and(
        eq(entries.recurringExpenseId, recurringExpenseId),
        eq(entries.month, month),
      ),
    );
  return id;
}

/** Lo que valdría el gasto fijo ese mes si no tuviera nada guardado. */
async function calculatedAmount(
  tx: Transaction,
  entry: Entry,
): Promise<Money | null> {
  const recurring = await listRecurring(tx);
  const expense = recurring.find((e) => e.id === entry.recurringExpenseId);
  return expense ? recurringAmountForMonth(expense, entry.month) : null;
}
