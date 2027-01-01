"use server";

import { z } from "zod";
import { setAmountFrom } from "@/data/entries";
import { changeGoalInstallment } from "@/data/goals";
import { setSalaryForMonth, setSalaryFrom } from "@/data/incomes";
import { addMonths, monthOf } from "@/domain/dates";
import { Rejected } from "@/domain/rejected";
import { today } from "@/lib/dates-es";
import { findEntry, findIncome } from "../find";
import { money, month } from "../inputs";
import { createSave } from "../save";

// Cambiar un gasto fijo solo un mes usa la misma acción que la pantalla Mes.

const save = createSave("/plan", {});

const target = z.object({ month, key: z.string().min(1), amount: money });
const PAID = "Ese registro ya no está pendiente. Recarga la página.";

export async function changeExpenseFrom(form: FormData) {
  return save(target, form, async (tx, { month, key, amount }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.status !== "pending") throw new Rejected(PAID);
    await setAmountFrom(tx, entry, amount);
  });
}

export async function changeSalaryOnce(form: FormData) {
  return save(target, form, async (tx, { month, key, amount }) => {
    const income = await findIncome(tx, month, key);
    if (income.status !== "pending") throw new Rejected(PAID);
    await setSalaryForMonth(tx, income, amount);
  });
}

export async function changeSalaryFrom(form: FormData) {
  return save(target, form, async (tx, { month, key, amount }) => {
    const income = await findIncome(tx, month, key);
    if (income.status !== "pending") throw new Rejected(PAID);
    await setSalaryFrom(tx, income, amount);
  });
}

export async function changeInstallment(form: FormData) {
  return save(
    z.object({
      goalId: z.uuid(),
      id: z.uuid(),
      amount: money,
      strategy: z.enum(["new-month", "next", "spread"]),
    }),
    form,
    (tx, { goalId, id, amount, strategy }) =>
      changeGoalInstallment(
        tx,
        goalId,
        id,
        amount,
        strategy,
        addMonths(monthOf(today()), 1),
      ),
  );
}
