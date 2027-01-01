import type { IsoDate } from "@/domain/dates";
import type { Money } from "@/domain/money";
import type { Recurring } from "@/domain/month-view";
import type { Transaction } from "./run-as-user";
import { recurringAmounts, recurringExpenses } from "./schema";

export async function listRecurring(tx: Transaction): Promise<Recurring[]> {
  const expenses = await tx
    .select()
    .from(recurringExpenses)
    .orderBy(recurringExpenses.name);
  const amounts = await tx.select().from(recurringAmounts);
  return expenses.map((expense) => ({
    ...expense,
    amounts: amounts.filter((item) => item.recurringExpenseId === expense.id),
  }));
}

export async function createRecurring(
  tx: Transaction,
  { amount, ...expense }: NewRecurring,
): Promise<string> {
  const [{ id }] = await tx
    .insert(recurringExpenses)
    .values(expense)
    .returning({ id: recurringExpenses.id });
  await setRecurringAmount(tx, id, amount, expense.startsOn);
  return id;
}

type NewRecurring = {
  name: string;
  groupName?: string | null;
  startsOn: IsoDate;
  endsOn?: IsoDate | null;
  amount: Money;
};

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
