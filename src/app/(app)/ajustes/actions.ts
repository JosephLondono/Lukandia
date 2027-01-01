"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import { endSession, getCurrentUser } from "@/data/auth";
import { correctSalary, deleteSalary, setSalary } from "@/data/incomes";
import {
  createRecurring,
  deleteRecurring,
  deleteRecurringAmount,
  endRecurring,
  setRecurringAmount,
  updateRecurring,
} from "@/data/recurring";
import type { Transaction } from "@/data/run-as-user";
import { withUser } from "@/data/with-user";
import { parseMoney } from "@/domain/money";

const money = z.string().transform((text, context) => {
  const amount = parseMoney(text);
  if (amount !== null) return amount;
  context.addIssue({ code: "custom", message: "Escribe un monto válido." });
  return z.NEVER;
});
const date = z.iso
  .date("Elige una fecha válida.")
  .refine((value) => value >= "2000-01-01" && value < "2100-01-01", {
    error: "Elige una fecha entre 2000 y 2099.",
  });
const month = date.refine((value) => value.endsWith("-01"), {
  error: "Elige un mes válido.",
});
const id = z.uuid("Ese registro no es válido.");
const details = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, "Escribe un nombre.")
      .max(60, "El nombre es muy largo."),
    groupName: z
      .string()
      .trim()
      .max(40, "El grupo es muy largo.")
      .transform((text) => text || null),
    startsOn: month,
    endsOn: month.optional().transform((value) => value ?? null),
  })
  .refine(({ startsOn, endsOn }) => !endsOn || endsOn >= startsOn, {
    error: "El último mes no puede ser anterior al de inicio.",
  });

const rate = z.object({ monthlyAmount: money, effectiveFrom: date });
const amountFrom = z.object({ id, amount: money, effectiveFrom: month });

const LOGIN = "/login?next=/ajustes";

// Lo que la base rechaza y la persona puede corregir.
const rejections: Record<string, string> = {
  salary_rates_one_per_date: "Ya hay otro salario desde esa fecha.",
  recurring_expenses_dates_valid:
    "El último mes no puede ser anterior al de inicio.",
  entries_recurring_expense_fk:
    "Este gasto ya tiene pagos. En lugar de borrarlo, termínalo.",
};

/** Valida lo recibido y lo guarda con el usuario de la sesión. */
async function save<T>(
  schema: z.ZodType<T>,
  form: FormData,
  work: (tx: Transaction, input: T) => Promise<unknown>,
): Promise<ActionResult> {
  if (!(await getCurrentUser())) redirect(LOGIN);
  const input = schema.safeParse(Object.fromEntries(form));
  if (!input.success) return input.error.issues[0].message;
  try {
    await withUser((tx) => work(tx, input.data));
  } catch (error) {
    const { constraint_name: rule = "", code } = causeOf(error);
    if (rejections[rule]) return rejections[rule];
    if (rule.endsWith("_user_id_users_id_fk")) {
      // La sesión sigue firmada, pero su usuario ya no existe.
      await endSession();
      redirect(LOGIN);
    }
    // Sin el error completo: trae los datos que se intentaron guardar.
    console.error("No se pudo guardar en Ajustes", { rule, code });
    return "No pudimos guardar. Inténtalo de nuevo.";
  }
  revalidatePath("/", "layout");
  return null;
}

function causeOf(error: unknown): { constraint_name?: string; code?: string } {
  return (error as { cause?: object } | null)?.cause ?? {};
}

export async function changeSalary(form: FormData) {
  return save(rate, form, setSalary);
}

export async function fixSalary(form: FormData) {
  return save(rate.extend({ id }), form, (tx, { id, ...values }) =>
    correctSalary(tx, id, values),
  );
}

export async function removeSalary(form: FormData) {
  return save(z.object({ id }), form, (tx, input) =>
    deleteSalary(tx, input.id),
  );
}

export async function addExpense(form: FormData) {
  return save(
    z.intersection(details, z.object({ amount: money })),
    form,
    createRecurring,
  );
}

export async function fixExpense(form: FormData) {
  return save(
    z.intersection(details, z.object({ id })),
    form,
    (tx, { id, ...values }) => updateRecurring(tx, id, values),
  );
}

/** Sirve para un valor nuevo y para corregir uno: la fecha lo identifica. */
export async function setExpenseAmount(form: FormData) {
  return save(amountFrom, form, (tx, input) =>
    setRecurringAmount(tx, input.id, input.amount, input.effectiveFrom),
  );
}

export async function removeExpenseAmount(form: FormData) {
  return save(amountFrom.omit({ amount: true }), form, (tx, input) =>
    deleteRecurringAmount(tx, input.id, input.effectiveFrom),
  );
}

export async function endExpense(form: FormData) {
  return save(z.object({ id, lastMonth: month }), form, (tx, input) =>
    endRecurring(tx, input.id, input.lastMonth),
  );
}

export async function removeExpense(form: FormData) {
  return save(z.object({ id }), form, (tx, input) =>
    deleteRecurring(tx, input.id),
  );
}
