"use server";

import { z } from "zod";
import {
  correctPayment,
  correctPending,
  createEntry,
  deleteEntry,
  payEntries,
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
import { Rejected } from "@/domain/rejected";
import { findEntry, findIncome } from "./find";
import {
  date,
  jsonList,
  money,
  moneyNumber,
  month,
  name,
  optionalDate,
} from "./inputs";
import { createSave } from "./save";

const save = createSave("/", {});

const target = z.object({ month, key: z.string().min(1) });

const payment = target.extend({ amount: money, on: date });

export async function pay(form: FormData) {
  return save(payment, form, async (tx, { month, key, ...paid }) => {
    const entry = await findEntry(tx, month, key);
    if (!(await payEntry(tx, entry, paid))) {
      throw new Rejected("Este gasto ya estaba pagado.");
    }
  });
}

const MAX_GROUP = 100;

/** Paga de una vez los gastos elegidos de un grupo. */
export async function payGroup(form: FormData) {
  return save(
    z.object({
      month,
      on: date,
      payments: jsonList(
        z.object({ key: z.string().min(1), amount: moneyNumber }),
        MAX_GROUP,
      ),
    }),
    form,
    async (tx, { month, on, payments }) => {
      const found = [];
      for (const { key, amount } of payments) {
        found.push({ entry: await findEntry(tx, month, key), amount });
      }
      await payEntries(tx, found, on);
    },
  );
}

export async function undoGroup(form: FormData) {
  return save(
    z.object({ month, keys: jsonList(z.string().min(1), MAX_GROUP) }),
    form,
    async (tx, { month, keys }) => {
      for (const key of keys) {
        await undoEntry(tx, await findEntry(tx, month, key));
      }
    },
  );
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
