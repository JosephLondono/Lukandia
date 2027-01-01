import { z } from "zod";
import { setAmountFrom } from "@/data/entries";
import { changeGoalInstallment } from "@/data/goals";
import { setSalaryForMonth, setSalaryFrom } from "@/data/incomes";
import { addMonths, monthOf } from "@/domain/dates";
import { Rejected } from "@/domain/rejected";
import { today } from "@/lib/dates-es";
import { command, forPage } from "./command";
import { findEntry, findIncome } from "./find";
import { money, month } from "./inputs";

// Cambiar un gasto fijo solo un mes usa la misma acción que la pantalla Mes.

const target = z.object({ month, key: z.string().min(1), amount: money });
const PAID = "Ese registro ya no está pendiente. Recarga la página.";

const changeExpenseFromCommand = command(
  target,
  async (tx, { month, key, amount }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.status !== "pending") throw new Rejected(PAID);
    await setAmountFrom(tx, entry, amount);
  },
);

const changeSalaryOnceCommand = command(
  target,
  async (tx, { month, key, amount }) => {
    const income = await findIncome(tx, month, key);
    if (income.status !== "pending") throw new Rejected(PAID);
    await setSalaryForMonth(tx, income, amount);
  },
);

const changeSalaryFromCommand = command(
  target,
  async (tx, { month, key, amount }) => {
    const income = await findIncome(tx, month, key);
    if (income.status !== "pending") throw new Rejected(PAID);
    await setSalaryFrom(tx, income, amount);
  },
);

const changeInstallmentCommand = command(
  z.object({
    goalId: z.uuid(),
    id: z.uuid(),
    amount: money,
    strategy: z.enum(["new-month", "next", "spread"]),
  }),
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

export const planCommands = forPage(
  "/plan",
  {},
  {
    changeExpenseFrom: changeExpenseFromCommand,
    changeSalaryOnce: changeSalaryOnceCommand,
    changeSalaryFrom: changeSalaryFromCommand,
    changeInstallment: changeInstallmentCommand,
  },
);
