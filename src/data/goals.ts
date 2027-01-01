import { and, asc, eq, getTableColumns, isNotNull, ne } from "drizzle-orm";
import type { IsoDate, Month } from "@/domain/dates";
import {
  changeInstallment,
  type GoalKind,
  goalProgress,
  type Installment,
  payInstallment,
  postponeInstallment,
  type ShortfallStrategy,
  statusAfterPayment,
  undoInstallment,
} from "@/domain/goals";
import { type Money, sum } from "@/domain/money";
import type { Entry } from "@/domain/month-view";
import { Rejected } from "@/domain/rejected";
import { createEntry, type Payment } from "./entries";
import type { Transaction } from "./run-as-user";
import { entries, goals } from "./schema";

const { userId: _, createdAt: __, ...goalColumns } = getTableColumns(goals);
const {
  userId: ___,
  createdAt: ____,
  ...entryColumns
} = getTableColumns(entries);

export type Goal = Omit<typeof goals.$inferSelect, "userId" | "createdAt"> & {
  installments: Entry[];
};

/** Un abono pendiente, tal como lo deja la persona en el plan. */
export type PlannedInstallment = {
  id: string | null;
  month: Month;
  amount: Money;
};

/** Las metas con sus abonos, del primero al último. */
export async function listGoals(tx: Transaction): Promise<Goal[]> {
  const rows = await tx
    .select(goalColumns)
    .from(goals)
    .orderBy(asc(goals.createdAt));
  const installments = await tx
    .select(entryColumns)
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
  goal: { kind: GoalKind; name: string; targetAmount: Money },
  plan: readonly Installment[],
): Promise<string> {
  assertBalanced(goal.targetAmount, plan);
  const [{ id }] = await tx
    .insert(goals)
    .values(goal)
    .returning({ id: goals.id });
  await tx.insert(entries).values(
    plan.map(({ month, plannedAmount }) => ({
      goalId: id,
      name: goal.name,
      month,
      plannedAmount,
    })),
  );
  return id;
}

/** Paga un abono y reacomoda los demás, todo o nada. */
export async function payGoalInstallment(
  tx: Transaction,
  goalId: string,
  entryId: string,
  { amount, on }: Payment,
  strategy: ShortfallStrategy,
  notBefore: Month,
): Promise<void> {
  const goal = await lockActive(tx, goalId);
  const after = payInstallment(
    goal.installments,
    entryId,
    amount,
    strategy,
    notBefore,
  );
  await tx
    .update(entries)
    .set({ status: "paid", actualAmount: amount, paidOn: on })
    .where(eq(entries.id, entryId));
  await replacePending(tx, goal, after);
}

/**
 * Deja pendiente un abono pagado. Con `plan`, los pendientes quedan justo como
 * estaban antes de pagar; sin él, se ajustan para sumar el total.
 */
export async function undoGoalPayment(
  tx: Transaction,
  goalId: string,
  entryId: string,
  notBefore: Month,
  plan: readonly PlannedInstallment[] | null,
): Promise<void> {
  const goal = await lockGoal(tx, goalId);
  const isBought = goal.status === "done" && goal.kind === "purchase";
  if (goal.status === "cancelled" || isBought) {
    throw new Rejected("Esta meta ya está cerrada: sus pagos no cambian.");
  }
  const after = undoInstallment(
    goal.installments,
    entryId,
    goal.targetAmount,
    notBefore,
  );
  await tx
    .update(entries)
    .set({ status: "pending", actualAmount: null, paidOn: null })
    .where(eq(entries.id, entryId));
  const reopened = await lockGoal(tx, goalId);
  await replacePending(tx, reopened, plan ? withPlan(reopened, plan) : after);
}

/** Cambia el valor de un abono pendiente y reacomoda los demás. */
export async function changeGoalInstallment(
  tx: Transaction,
  goalId: string,
  entryId: string,
  amount: Money,
  strategy: ShortfallStrategy,
  notBefore: Month,
): Promise<void> {
  const goal = await lockActive(tx, goalId);
  const { installments } = goal;
  await replacePending(
    tx,
    goal,
    changeInstallment(installments, entryId, amount, strategy, notBefore),
  );
}

/** Este mes no se paga: el abono pasa al final del plan. */
export async function postponeGoalInstallment(
  tx: Transaction,
  goalId: string,
  entryId: string,
  notBefore: Month,
): Promise<void> {
  const goal = await lockActive(tx, goalId);
  await replacePending(
    tx,
    goal,
    postponeInstallment(goal.installments, entryId, notBefore),
  );
}

/** Cambia nombre, total y abonos pendientes. Lo pagado no se toca. */
export async function updateGoal(
  tx: Transaction,
  goalId: string,
  changes: { name: string; targetAmount: Money },
  plan: readonly PlannedInstallment[],
): Promise<void> {
  const goal = await lockActive(tx, goalId);
  await tx.update(goals).set(changes).where(eq(goals.id, goalId));
  await tx
    .update(entries)
    .set({ name: changes.name })
    .where(eq(entries.goalId, goalId));
  const changed = { ...goal, ...changes };
  await replacePending(tx, changed, withPlan(changed, plan));
}

/** Se quitan los pendientes; los pagados quedan en su mes. */
export async function cancelGoal(
  tx: Transaction,
  goalId: string,
): Promise<void> {
  await lockActive(tx, goalId);
  await deletePending(tx, goalId);
  await tx
    .update(goals)
    .set({ status: "cancelled" })
    .where(eq(goals.id, goalId));
}

/** Solo si no tiene pagos: en ese caso se cancela, no se borra. */
export async function deleteGoal(
  tx: Transaction,
  goalId: string,
): Promise<void> {
  await deletePending(tx, goalId);
  await tx.delete(goals).where(eq(goals.id, goalId));
}

/**
 * Cierra una compra con lo que costó de verdad. Lo ahorrado ya está contado en
 * sus abonos: solo la diferencia, si costó más, es un gasto nuevo.
 */
export async function finishPurchase(
  tx: Transaction,
  goalId: string,
  cost: Money,
  on: IsoDate,
  month: Month,
): Promise<void> {
  const goal = await lockActive(tx, goalId);
  if (goal.kind !== "purchase")
    throw new Rejected("Esta meta no es una compra.");
  if (cost === 0) throw new Rejected("Escribe cuánto costó.");
  const { paid } = goalProgress(goal.targetAmount, goal.installments);
  await deletePending(tx, goalId);
  await tx
    .update(goals)
    .set({ status: "done", targetAmount: cost })
    .where(eq(goals.id, goalId));
  if (cost > paid) {
    await createEntry(tx, {
      month,
      name: `${goal.name} (diferencia)`,
      amount: cost - paid,
      dueOn: null,
      paidOn: on,
    });
  }
}

/** Bloquea la meta: dos cambios a la vez se hacen uno después del otro. */
async function lockGoal(tx: Transaction, id: string): Promise<Goal> {
  const [goal] = await tx
    .select(goalColumns)
    .from(goals)
    .where(eq(goals.id, id))
    .for("update");
  if (!goal) throw new Rejected("Esa meta ya no existe.");
  const installments = await tx
    .select(entryColumns)
    .from(entries)
    .where(eq(entries.goalId, id))
    .orderBy(asc(entries.month), asc(entries.createdAt));
  return { ...goal, installments };
}

async function lockActive(tx: Transaction, id: string): Promise<Goal> {
  const goal = await lockGoal(tx, id);
  if (goal.status !== "active")
    throw new Rejected("Esta meta ya está cerrada.");
  return goal;
}

/** Lo pagado de la meta, más los pendientes que eligió la persona. */
function withPlan(
  goal: Goal,
  plan: readonly PlannedInstallment[],
): Installment[] {
  const pending = goal.installments.filter((i) => i.status === "pending");
  const ids = new Set(pending.map((item) => item.id));
  const paid = goal.installments.filter((i) => i.status === "paid");
  return [
    ...paid,
    ...plan.map(({ id, month, amount }) => ({
      // Uno que ya no existe se crea otra vez.
      id: id && ids.has(id) ? id : null,
      month,
      plannedAmount: amount,
      actualAmount: null,
    })),
  ];
}

/** Guarda los abonos pendientes y deja la meta activa o terminada. */
async function replacePending(
  tx: Transaction,
  goal: Goal,
  after: readonly Installment[],
): Promise<void> {
  assertBalanced(goal.targetAmount, after);
  const before = new Map(goal.installments.map((item) => [item.id, item]));
  const kept = new Set(after.map((item) => item.id));

  for (const item of goal.installments) {
    if (item.id && item.status === "pending" && !kept.has(item.id)) {
      await tx.delete(entries).where(eq(entries.id, item.id));
    }
  }
  for (const { id, month, plannedAmount, actualAmount } of after) {
    if (actualAmount !== null) continue;
    if (id === null) {
      await tx
        .insert(entries)
        .values({ goalId: goal.id, name: goal.name, month, plannedAmount });
      continue;
    }
    const old = before.get(id);
    if (old?.month !== month || old.plannedAmount !== plannedAmount) {
      await tx
        .update(entries)
        .set({ month, plannedAmount })
        .where(eq(entries.id, id));
    }
  }
  const status = statusAfterPayment(goal.kind, goal.targetAmount, after);
  await tx.update(goals).set({ status }).where(eq(goals.id, goal.id));
}

function assertBalanced(target: Money, plan: readonly Installment[]): void {
  if (plan.some((item) => item.actualAmount === null && !item.plannedAmount)) {
    throw new Rejected("Cada abono debe ser mayor que cero.");
  }
  const total = sum(plan.map((i) => i.actualAmount ?? i.plannedAmount));
  if (total !== target) {
    throw new Rejected("Los abonos no suman el total de la meta.");
  }
}

async function deletePending(tx: Transaction, goalId: string): Promise<void> {
  await tx
    .delete(entries)
    .where(and(eq(entries.goalId, goalId), ne(entries.status, "paid")));
}
