import { z } from "zod";
import {
  cancelGoal,
  createGoal,
  deleteGoal,
  finishPurchase,
  payGoalInstallment,
  postponeGoalInstallment,
  undoGoalPayment,
  updateGoal,
} from "@/data/goals";
import { addMonths, type Month, monthOf } from "@/domain/dates";
import { planByAmount, planInstallments } from "@/domain/goals";
import { MAX_MONEY } from "@/domain/money";
import { today } from "@/lib/dates-es";
import { command, forPage } from "./command";
import { date, money, month, name } from "./inputs";

const id = z.uuid("Ese registro no es válido.");
const installment = z.object({ goalId: id, id });

/** Los abonos pendientes llegan como JSON en un solo campo. */
const plan = z
  .string()
  .transform((text, context) => {
    try {
      return JSON.parse(text);
    } catch {
      context.addIssue({ code: "custom", message: "El plan no es válido." });
      return z.NEVER;
    }
  })
  .pipe(
    z
      .array(
        z.object({
          id: id.nullable(),
          month,
          amount: z
            .int("Escribe un monto válido.")
            .min(1, "Cada abono debe ser mayor que cero.")
            .max(MAX_MONEY, "Escribe un monto válido."),
        }),
      )
      .max(240, "Son demasiados abonos."),
  );

/** Un abono nuevo no puede caer en un mes que ya pasó o que ya se pagó. */
function nextMonth(): Month {
  return addMonths(monthOf(today()), 1);
}

const newGoal = z
  .object({
    kind: z.enum(["debt", "saving", "purchase"], "Elige qué es."),
    name,
    targetAmount: money,
    firstMonth: month,
    mode: z.enum(["months", "amount"]),
    months: z.coerce.number("Escribe en cuántos meses.").optional(),
    perMonth: money.optional(),
  })
  .refine(({ targetAmount }) => targetAmount > 0, {
    error: "El total debe ser mayor que cero.",
  });

const addGoalCommand = command(newGoal, (tx, input) => {
  const { targetAmount, firstMonth, mode, months, perMonth } = input;
  const installments =
    mode === "months"
      ? planInstallments(targetAmount, firstMonth, months ?? 0)
      : planByAmount(targetAmount, firstMonth, perMonth ?? 0);
  const { kind, name } = input;
  return createGoal(tx, { kind, name, targetAmount }, installments);
});

const payInstallmentCommand = command(
  installment.extend({
    amount: money,
    on: date,
    strategy: z.enum(["new-month", "next", "spread"]).default("new-month"),
  }),
  (tx, { goalId, id, strategy, ...payment }) =>
    payGoalInstallment(tx, goalId, id, payment, strategy, nextMonth()),
);

/** `plan` es cómo estaban los pendientes antes de pagar, para dejarlos igual. */
const undoInstallmentCommand = command(
  installment.extend({ plan: plan.optional() }),
  (tx, { goalId, id, plan }) =>
    undoGoalPayment(tx, goalId, id, nextMonth(), plan ?? null),
);

const postponeInstallmentCommand = command(installment, (tx, { goalId, id }) =>
  postponeGoalInstallment(tx, goalId, id, nextMonth()),
);

const editGoalCommand = command(
  z
    .object({ goalId: id, name, targetAmount: money, plan })
    .refine(({ targetAmount }) => targetAmount > 0, {
      error: "El total debe ser mayor que cero.",
    }),
  (tx, { goalId, plan, ...changes }) => updateGoal(tx, goalId, changes, plan),
);

const goal = z.object({ goalId: id });

const cancelGoalCommand = command(goal, (tx, { goalId }) =>
  cancelGoal(tx, goalId),
);

const removeGoalCommand = command(goal, (tx, { goalId }) =>
  deleteGoal(tx, goalId),
);

const finishGoalCommand = command(
  goal.extend({ cost: money, on: date }),
  (tx, { goalId, cost, on }) =>
    finishPurchase(tx, goalId, cost, on, monthOf(on)),
);

export const goalCommands = forPage(
  "/metas",
  {
    entries_goal_fk:
      "Esta meta ya tiene pagos. En lugar de borrarla, cancélala.",
  },
  {
    addGoal: addGoalCommand,
    payInstallment: payInstallmentCommand,
    undoInstallment: undoInstallmentCommand,
    postponeInstallment: postponeInstallmentCommand,
    editGoal: editGoalCommand,
    cancelGoal: cancelGoalCommand,
    // Su página deja de existir.
    removeGoal: { ...removeGoalCommand, goTo: "/metas" },
    finishGoal: finishGoalCommand,
  },
);
