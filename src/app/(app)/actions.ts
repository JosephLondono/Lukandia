"use server";

import { z } from "zod";
import {
  correctPayment,
  correctPending,
  createEntry,
  deleteEntry,
  payEntry,
  setMonthAmount,
  skipEntry,
  undoEntry,
} from "@/data/entries";
import {
  correctExpected,
  correctReceived,
  createIncome,
  deleteIncome,
  receiveIncome,
  undoIncome,
} from "@/data/incomes";
import { loadMonth } from "@/data/month";
import type { Transaction } from "@/data/run-as-user";
import type { Month } from "@/domain/dates";
import { entryKey, incomeKey } from "@/domain/month-view";
import { date, money, month, name, optionalDate } from "./inputs";
import { createSave, Rejected } from "./save";

const save = createSave("/", {});

// Cada acción busca el registro en su mes en vez de confiar en lo que envía el
// navegador: así el valor planeado siempre sale de la base.
const target = z.object({ month, key: z.string().min(1) });

const GONE = "Ese registro ya no existe. Recarga la página.";
const FROM_GOAL = "Los abonos de una meta se cambian desde Metas.";

async function findEntry(tx: Transaction, month: Month, key: string) {
  const { entries } = await loadMonth(tx, month);
  const entry = entries.find((item) => entryKey(item) === key);
  if (!entry) throw new Rejected(GONE);
  return entry;
}

async function findIncome(tx: Transaction, month: Month, key: string) {
  const { incomes } = await loadMonth(tx, month);
  const income = incomes.find((item) => incomeKey(item) === key);
  if (!income) throw new Rejected(GONE);
  return income;
}

const payment = target.extend({ amount: money, on: date });

export async function pay(form: FormData) {
  return save(payment, form, async (tx, { month, key, ...paid }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.goalId && paid.amount !== entry.plannedAmount) {
      throw new Rejected(FROM_GOAL);
    }
    if (!(await payEntry(tx, entry, paid))) {
      throw new Rejected("Este gasto ya estaba pagado.");
    }
  });
}

export async function receive(form: FormData) {
  return save(payment, form, async (tx, { month, key, ...received }) => {
    const income = await findIncome(tx, month, key);
    if (!(await receiveIncome(tx, income, received))) {
      throw new Rejected("Este ingreso ya estaba recibido.");
    }
  });
}

export async function skip(form: FormData) {
  return save(target, form, async (tx, { month, key }) => {
    const entry = await findEntry(tx, month, key);
    if (!entry.recurringExpenseId) {
      throw new Rejected("Solo se pueden omitir los gastos fijos.");
    }
    await skipEntry(tx, entry);
  });
}

export async function undoExpense(form: FormData) {
  return save(target, form, async (tx, { month, key }) =>
    undoEntry(tx, await findEntry(tx, month, key)),
  );
}

export async function undoReceived(form: FormData) {
  return save(target, form, async (tx, { month, key }) =>
    undoIncome(tx, await findIncome(tx, month, key)),
  );
}

const correction = payment.extend({ name: name.optional() });

export async function correctPaid(form: FormData) {
  return save(correction, form, async (tx, { month, key, ...changes }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.goalId) throw new Rejected(FROM_GOAL);
    // El nombre de un gasto fijo se cambia en Ajustes.
    const name = entry.recurringExpenseId ? undefined : changes.name;
    await correctPayment(tx, entry, { ...changes, name });
  });
}

export async function correctIncome(form: FormData) {
  return save(correction, form, async (tx, { month, key, ...changes }) => {
    const income = await findIncome(tx, month, key);
    const name = income.kind === "salary" ? undefined : changes.name;
    await correctReceived(tx, income, { ...changes, name });
  });
}

const pendingExpense = target.extend({
  name: name.optional(),
  amount: money,
  dueOn: optionalDate,
});

export async function correctPendingExpense(form: FormData) {
  return save(pendingExpense, form, async (tx, { month, key, ...changes }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.goalId) throw new Rejected(FROM_GOAL);
    if (entry.recurringExpenseId) {
      await setMonthAmount(tx, entry, changes.amount);
    } else {
      const { name = entry.name } = changes;
      await correctPending(tx, entry, { ...changes, name });
    }
  });
}

export async function correctPendingIncome(form: FormData) {
  return save(
    target.extend({ name, amount: money }),
    form,
    async (tx, { month, key, ...changes }) =>
      correctExpected(tx, await findIncome(tx, month, key), changes),
  );
}

export async function removeExpense(form: FormData) {
  return save(target, form, async (tx, { month, key }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.goalId) throw new Rejected(FROM_GOAL);
    if (entry.recurringExpenseId) {
      throw new Rejected("Los gastos fijos se borran en Ajustes.");
    }
    await deleteEntry(tx, entry);
  });
}

export async function removeIncome(form: FormData) {
  return save(target, form, async (tx, { month, key }) => {
    const income = await findIncome(tx, month, key);
    if (income.kind === "salary") {
      throw new Rejected("El salario se cambia en Ajustes.");
    }
    await deleteIncome(tx, income);
  });
}

/** Sin `on`, queda pendiente. */
const added = z.object({ month, name, amount: money, on: optionalDate });

export async function addExpense(form: FormData) {
  return save(
    added.extend({ dueOn: optionalDate }),
    form,
    (tx, { on, ...expense }) => createEntry(tx, { ...expense, paidOn: on }),
  );
}

export async function addIncome(form: FormData) {
  return save(added, form, (tx, { on, ...income }) =>
    createIncome(tx, { ...income, receivedOn: on }),
  );
}
