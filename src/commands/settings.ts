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
import { command, forPage } from "./command";
import { date, money, month, name } from "./inputs";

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

const changeSalaryCommand = command(rate, setSalary);

const fixSalaryCommand = command(rate.extend({ id }), (tx, { id, ...values }) =>
  correctSalary(tx, id, values),
);

const removeSalaryCommand = command(z.object({ id }), (tx, input) =>
  deleteSalary(tx, input.id),
);

const addRecurringCommand = command(
  z.intersection(details, z.object({ amount: money })),
  createRecurring,
);

const fixRecurringCommand = command(
  z.intersection(details, z.object({ id })),
  (tx, { id, ...values }) => updateRecurring(tx, id, values),
);

/** Sirve para un valor nuevo y para corregir uno: la fecha lo identifica. */
const setRecurringValueCommand = command(amountFrom, (tx, input) =>
  setRecurringAmount(tx, input.id, input.amount, input.effectiveFrom),
);

const removeRecurringValueCommand = command(
  amountFrom.omit({ amount: true }),
  (tx, input) => deleteRecurringAmount(tx, input.id, input.effectiveFrom),
);

const endRecurringExpenseCommand = command(
  z.object({ id, lastMonth: month }),
  (tx, input) => endRecurring(tx, input.id, input.lastMonth),
);

const removeRecurringCommand = command(z.object({ id }), (tx, input) =>
  deleteRecurring(tx, input.id),
);

export const settingsCommands = forPage(
  "/ajustes",
  {
    salary_rates_one_per_date: "Ya hay otro salario desde esa fecha.",
    recurring_expenses_dates_valid:
      "El último mes no puede ser anterior al de inicio.",
    entries_recurring_expense_fk:
      "Este gasto ya tiene pagos. En lugar de borrarlo, termínalo.",
  },
  {
    changeSalary: changeSalaryCommand,
    fixSalary: fixSalaryCommand,
    removeSalary: removeSalaryCommand,
    addRecurring: addRecurringCommand,
    fixRecurring: fixRecurringCommand,
    setRecurringValue: setRecurringValueCommand,
    removeRecurringValue: removeRecurringValueCommand,
    endRecurringExpense: endRecurringExpenseCommand,
    removeRecurring: removeRecurringCommand,
  },
);
