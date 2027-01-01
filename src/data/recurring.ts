import { and, asc, eq, gt, isNotNull, ne } from "drizzle-orm";
import type { IsoDate, Month } from "@/domain/dates";
import { resolveGroup } from "@/domain/groups";
import type { Money } from "@/domain/money";
import type { Transaction } from "./run-as-user";
import { entries, recurringAmounts, recurringExpenses } from "./schema";

/** Los gastos fijos con sus valores, del primero al último. */
export async function listRecurring(tx: Transaction) {
  const expenses = await tx
    .select({
      id: recurringExpenses.id,
      name: recurringExpenses.name,
      groupName: recurringExpenses.groupName,
      startsOn: recurringExpenses.startsOn,
      endsOn: recurringExpenses.endsOn,
    })
    .from(recurringExpenses)
    .orderBy(recurringExpenses.name);
  const amounts = await tx
    .select({
      id: recurringAmounts.id,
      expenseId: recurringAmounts.recurringExpenseId,
      amount: recurringAmounts.amount,
      effectiveFrom: recurringAmounts.effectiveFrom,
    })
    .from(recurringAmounts)
    .orderBy(recurringAmounts.effectiveFrom);
  return expenses.map((expense) => ({
    ...expense,
    amounts: amounts
      .filter((item) => item.expenseId === expense.id)
      .map(({ expenseId: _, ...item }) => item),
  }));
}

type RecurringDetails = {
  name: string;
  groupName: string | null;
  startsOn: IsoDate;
  endsOn: IsoDate | null;
};

export async function createRecurring(
  tx: Transaction,
  { amount, ...details }: RecurringDetails & { amount: Money },
): Promise<string> {
  const [{ id }] = await tx
    .insert(recurringExpenses)
    .values({ ...details, groupName: await groupFor(tx, details) })
    .returning({ id: recurringExpenses.id });
  await setRecurringAmount(tx, id, amount, details.startsOn);
  return id;
}

/** Corrige nombre, grupo o meses. Los pagos ya hechos no cambian. */
export async function updateRecurring(
  tx: Transaction,
  id: string,
  details: RecurringDetails,
): Promise<void> {
  await tx
    .update(recurringExpenses)
    .set({ ...details, groupName: await groupFor(tx, details, id) })
    .where(eq(recurringExpenses.id, id));
  const first = await firstAmount(tx, id);
  if (first && first.effectiveFrom > details.startsOn) {
    // Empieza antes que su primer valor: ese valor debe cubrir todo el período.
    await tx
      .update(recurringAmounts)
      .set({ effectiveFrom: details.startsOn })
      .where(eq(recurringAmounts.id, first.id));
  }
  if (details.endsOn) await discardAfter(tx, id, details.endsOn);
}

/** Fija el último mes. Los anteriores y lo pagado se conservan. */
export async function endRecurring(
  tx: Transaction,
  id: string,
  lastMonth: Month,
): Promise<void> {
  await tx
    .update(recurringExpenses)
    .set({ endsOn: lastMonth })
    .where(eq(recurringExpenses.id, id));
  await discardAfter(tx, id, lastMonth);
}

/** Falla si tiene pagos: en ese caso se termina, no se borra. */
export async function deleteRecurring(
  tx: Transaction,
  id: string,
): Promise<void> {
  await tx
    .delete(entries)
    .where(and(eq(entries.recurringExpenseId, id), ne(entries.status, "paid")));
  await tx.delete(recurringExpenses).where(eq(recurringExpenses.id, id));
}

/** Cambia el valor desde una fecha. Repetir la fecha corrige su valor. */
export async function setRecurringAmount(
  tx: Transaction,
  recurringExpenseId: string,
  amount: Money,
  effectiveFrom: IsoDate,
): Promise<void> {
  await tx
    .insert(recurringAmounts)
    .values({ recurringExpenseId, amount, effectiveFrom })
    .onConflictDoUpdate({
      target: [
        recurringAmounts.recurringExpenseId,
        recurringAmounts.effectiveFrom,
      ],
      set: { amount },
    });
}

/** Quita un cambio de valor: vuelve a regir el anterior. */
export async function deleteRecurringAmount(
  tx: Transaction,
  recurringExpenseId: string,
  effectiveFrom: IsoDate,
): Promise<void> {
  const first = await firstAmount(tx, recurringExpenseId);
  // Sin el primer valor, los meses iniciales quedarían sin monto.
  if (first?.effectiveFrom === effectiveFrom) return;
  await tx
    .delete(recurringAmounts)
    .where(
      and(
        eq(recurringAmounts.recurringExpenseId, recurringExpenseId),
        eq(recurringAmounts.effectiveFrom, effectiveFrom),
      ),
    );
}

/** Si el grupo ya existe en otro gasto, usa su nombre tal como está escrito. */
async function groupFor(
  tx: Transaction,
  { groupName }: RecurringDetails,
  ownId?: string,
): Promise<string | null> {
  if (groupName === null) return null;
  const rows = await tx
    .select({ name: recurringExpenses.groupName })
    .from(recurringExpenses)
    .where(
      and(
        isNotNull(recurringExpenses.groupName),
        ownId ? ne(recurringExpenses.id, ownId) : undefined,
      ),
    );
  return resolveGroup(
    groupName,
    rows.flatMap((row) => row.name ?? []),
  );
}

async function firstAmount(tx: Transaction, recurringExpenseId: string) {
  const [first] = await tx
    .select()
    .from(recurringAmounts)
    .where(eq(recurringAmounts.recurringExpenseId, recurringExpenseId))
    .orderBy(asc(recurringAmounts.effectiveFrom))
    .limit(1);
  return first;
}

/** Quita lo pendiente u omitido que quedó guardado después del último mes. */
async function discardAfter(tx: Transaction, id: string, lastMonth: Month) {
  await tx
    .delete(entries)
    .where(
      and(
        eq(entries.recurringExpenseId, id),
        gt(entries.month, lastMonth),
        ne(entries.status, "paid"),
      ),
    );
}
