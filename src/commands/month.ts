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
import { command, forPage } from "./command";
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

const target = z.object({ month, key: z.string().min(1) });

const payment = target.extend({ amount: money, on: date });

const payCommand = command(payment, async (tx, { month, key, ...paid }) => {
  const entry = await findEntry(tx, month, key);
  if (!(await payEntry(tx, entry, paid))) {
    throw new Rejected("Este gasto ya estaba pagado.");
  }
});

const MAX_GROUP = 100;

/** Paga de una vez los gastos elegidos de un grupo. */
const payGroupCommand = command(
  z.object({
    month,
    on: date,
    payments: jsonList(
      z.object({ key: z.string().min(1), amount: moneyNumber }),
      MAX_GROUP,
    ),
  }),
  async (tx, { month, on, payments }) => {
    const found = [];
    for (const { key, amount } of payments) {
      found.push({ entry: await findEntry(tx, month, key), amount });
    }
    await payEntries(tx, found, on);
  },
);

const undoGroupCommand = command(
  z.object({ month, keys: jsonList(z.string().min(1), MAX_GROUP) }),
  async (tx, { month, keys }) => {
    for (const key of keys) {
      await undoEntry(tx, await findEntry(tx, month, key));
    }
  },
);

const receiveCommand = command(
  payment,
  async (tx, { month, key, ...received }) => {
    const income = await findIncome(tx, month, key);
    if (!(await receiveIncome(tx, income, received))) {
      throw new Rejected("Este ingreso ya estaba recibido.");
    }
  },
);

const skipCommand = command(target, async (tx, { month, key }) => {
  const entry = await findEntry(tx, month, key);
  if (!entry.recurringExpenseId) {
    throw new Rejected("Solo se pueden omitir los gastos fijos.");
  }
  await skipEntry(tx, entry);
});

const undoExpenseCommand = command(target, async (tx, { month, key }) =>
  undoEntry(tx, await findEntry(tx, month, key)),
);

const undoReceivedCommand = command(target, async (tx, { month, key }) =>
  undoIncome(tx, await findIncome(tx, month, key)),
);

const correction = payment.extend({ name: name.optional() });

const correctPaidCommand = command(
  correction,
  async (tx, { month, key, ...changes }) => {
    const entry = await findEntry(tx, month, key);
    // El nombre de un gasto fijo se cambia en Ajustes.
    const name = entry.recurringExpenseId ? undefined : changes.name;
    await correctPayment(tx, entry, { ...changes, name });
  },
);

const correctIncomeCommand = command(
  correction,
  async (tx, { month, key, ...changes }) => {
    const income = await findIncome(tx, month, key);
    const name = income.kind === "salary" ? undefined : changes.name;
    await correctReceived(tx, income, { ...changes, name });
  },
);

const pendingExpense = target.extend({
  name: name.optional(),
  amount: money,
  dueOn: optionalDate,
});

const correctPendingExpenseCommand = command(
  pendingExpense,
  async (tx, { month, key, ...changes }) => {
    const entry = await findEntry(tx, month, key);
    if (entry.recurringExpenseId) {
      await setMonthAmount(tx, entry, changes.amount);
    } else {
      const { name = entry.name } = changes;
      await correctPending(tx, entry, { ...changes, name });
    }
  },
);

const correctPendingIncomeCommand = command(
  target.extend({ name, amount: money }),
  async (tx, { month, key, ...changes }) =>
    correctExpected(tx, await findIncome(tx, month, key), changes),
);

const removeExpenseCommand = command(target, async (tx, { month, key }) => {
  const entry = await findEntry(tx, month, key);
  if (entry.recurringExpenseId) {
    throw new Rejected("Los gastos fijos se borran en Ajustes.");
  }
  await deleteEntry(tx, entry);
});

const removeIncomeCommand = command(target, async (tx, { month, key }) => {
  const income = await findIncome(tx, month, key);
  if (income.kind === "salary") {
    throw new Rejected("El salario se cambia en Ajustes.");
  }
  await deleteIncome(tx, income);
});

/** Sin `on`, queda pendiente. */
const added = z.object({ month, name, amount: money, on: optionalDate });

const addExpenseCommand = command(
  added.extend({ dueOn: optionalDate }),
  (tx, { on, ...expense }) => createEntry(tx, { ...expense, paidOn: on }),
);

const addIncomeCommand = command(added, (tx, { on, ...income }) =>
  createIncome(tx, { ...income, receivedOn: on }),
);

export const monthCommands = forPage(
  "/",
  {},
  {
    pay: payCommand,
    payGroup: payGroupCommand,
    undoGroup: undoGroupCommand,
    receive: receiveCommand,
    skip: skipCommand,
    undoExpense: undoExpenseCommand,
    undoReceived: undoReceivedCommand,
    correctPaid: correctPaidCommand,
    correctIncome: correctIncomeCommand,
    correctPendingExpense: correctPendingExpenseCommand,
    correctPendingIncome: correctPendingIncomeCommand,
    removeExpense: removeExpenseCommand,
    removeIncome: removeIncomeCommand,
    addExpense: addExpenseCommand,
    addIncome: addIncomeCommand,
  },
);
