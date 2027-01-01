import { asc, isNotNull } from "drizzle-orm";
import type { Installment } from "@/domain/goals";
import type { Transaction } from "./run-as-user";
import { entries, goals } from "./schema";

/** Las metas con sus abonos, del primero al último. */
export async function listGoals(tx: Transaction) {
  const rows = await tx.select().from(goals).orderBy(goals.createdAt);
  const installments = await tx
    .select()
    .from(entries)
    .where(isNotNull(entries.goalId))
    .orderBy(asc(entries.month), asc(entries.createdAt));
  return rows.map((goal) => ({
    ...goal,
    installments: installments.filter((item) => item.goalId === goal.id),
  }));
}

export async function createGoal(
  tx: Transaction,
  goal: Pick<typeof goals.$inferInsert, "kind" | "name" | "targetAmount">,
  plan: readonly Installment[],
): Promise<string> {
  const [{ id }] = await tx
    .insert(goals)
    .values(goal)
    .returning({ id: goals.id });
  if (plan.length > 0) {
    await tx.insert(entries).values(
      plan.map(({ month, plannedAmount }) => ({
        goalId: id,
        name: goal.name,
        month,
        plannedAmount,
      })),
    );
  }
  return id;
}
