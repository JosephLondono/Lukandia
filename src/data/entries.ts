import { eq, isNotNull } from "drizzle-orm";
import type { Month } from "@/domain/dates";
import type { Transaction } from "./run-as-user";
import { entries } from "./schema";

type NewEntry = Omit<
  typeof entries.$inferInsert,
  "id" | "userId" | "createdAt"
>;

export function listEntries(tx: Transaction, month: Month) {
  return tx
    .select()
    .from(entries)
    .where(eq(entries.month, month))
    .orderBy(entries.dueOn, entries.createdAt);
}

/** Un gasto suelto. */
export async function createEntry(
  tx: Transaction,
  entry: Omit<NewEntry, "goalId" | "recurringExpenseId">,
): Promise<void> {
  await tx.insert(entries).values(entry);
}

/**
 * Guarda un gasto fijo de un mes al pagarlo, cambiarlo u omitirlo. Si ya
 * estaba guardado, lo actualiza: nunca quedan dos.
 */
export async function saveRecurringEntry(
  tx: Transaction,
  entry: Omit<NewEntry, "goalId"> & { recurringExpenseId: string },
): Promise<void> {
  await tx
    .insert(entries)
    .values(entry)
    .onConflictDoUpdate({
      target: [entries.recurringExpenseId, entries.month],
      targetWhere: isNotNull(entries.recurringExpenseId),
      set: {
        plannedAmount: entry.plannedAmount,
        actualAmount: entry.actualAmount ?? null,
        status: entry.status ?? "pending",
        dueOn: entry.dueOn ?? null,
        paidOn: entry.paidOn ?? null,
      },
    });
}
