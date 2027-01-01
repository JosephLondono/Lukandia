"use server";

import { z } from "zod";
import { correctSalary, deleteSalary, setSalary } from "@/data/incomes";
import {
  createRecurring,
  deleteRecurring,
  deleteRecurringAmount,
  endRecurring,
  setRecurringAmount,
  updateRecurring,
} from "@/data/recurring";
import { date, money, month, name } from "../inputs";
import { createSave } from "../save";

const id = z.uuid("Ese registro no es válido.");
const details = z
  .object({
    name,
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

// Lo que la base rechaza y la persona puede corregir.
const save = createSave("/ajustes", {
  salary_rates_one_per_date: "Ya hay otro salario desde esa fecha.",
  recurring_expenses_dates_valid:
    "El último mes no puede ser anterior al de inicio.",
  entries_recurring_expense_fk:
    "Este gasto ya tiene pagos. En lugar de borrarlo, termínalo.",
});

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
