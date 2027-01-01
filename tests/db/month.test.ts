import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import {
  correctPayment,
  correctPending,
  createEntry,
  payEntries,
  payEntry,
  setAmountFrom,
  setMonthAmount,
  skipEntry,
  undoEntry,
} from "../../src/data/entries";
import {
  createIncome,
  receiveIncome,
  setSalary,
  setSalaryForMonth,
  setSalaryFrom,
  undoIncome,
} from "../../src/data/incomes";
import { loadMonth } from "../../src/data/month";
import { createRecurring, setRecurringAmount } from "../../src/data/recurring";
import { runAsUser, type Transaction } from "../../src/data/run-as-user";
import type { Entry } from "../../src/domain/month-view";
import { connectAdmin, connectApp } from "./helpers";

const MONTH = "2030-03-01";
const first = connectApp();
const second = connectApp();
const admin = connectAdmin();
const user = crypto.randomUUID();
const run = <T>(work: (tx: Transaction) => Promise<T>, { db } = first) =>
  runAsUser(db, user, work);
const load = () => run((tx) => loadMonth(tx, MONTH));
const payment = (amount: number) => ({ amount, on: "2030-03-10" });
let gymId = "";

/** Busca el gasto y hace algo con él, como las acciones de la pantalla. */
const withEntry = (
  name: string,
  work: (tx: Transaction, entry: Entry) => Promise<unknown>,
) =>
  run(async (tx) => {
    const { entries } = await loadMonth(tx, MONTH);
    const entry = entries.find((item) => item.name === name);
    if (!entry) throw new Error(`No existe ${name}`);
    return work(tx, entry);
  });

beforeAll(async () => {
  await admin`insert into auth.users (id, email)
    values (${user}, ${`${user}@lukandia.test`})`;
});
beforeEach(async () => {
  for (const table of [
    "entries",
    "incomes",
    "recurring_expenses",
    "salary_rates",
  ]) {
    await admin`delete from ${admin(table)} where user_id = ${user}`;
  }
  await run(async (tx) => {
    await setSalary(tx, { monthlyAmount: 1_000, effectiveFrom: "2030-01-01" });
    gymId = await createRecurring(tx, {
      name: "Gimnasio",
      groupName: null,
      startsOn: "2030-01-01",
      endsOn: null,
      amount: 80,
    });
  });
});
afterAll(async () => {
  await admin`delete from auth.users where id = ${user}`;
  await Promise.all([first.sql.end(), second.sql.end(), admin.end()]);
});

test("pagar un valor distinto actualiza el sobrante y conserva el planeado", async () => {
  await withEntry("Gimnasio", (tx, entry) => payEntry(tx, entry, payment(75)));
  const view = await load();
  expect(view.entries).toMatchObject([
    { plannedAmount: 80, actualAmount: 75, status: "paid" },
  ]);
  expect(view.leftover).toBe(925);
});

test("dos pagos a la vez, desde dos sitios, cuentan una sola vez", async () => {
  const [entry] = (await load()).entries;
  const results = await Promise.all([
    run((tx) => payEntry(tx, entry, payment(80)), first),
    run((tx) => payEntry(tx, entry, payment(70)), second),
  ]);
  expect(results.toSorted()).toEqual([false, true]);
  expect((await load()).entries).toHaveLength(1);
});

test("deshacer un pago o una omisión deja el mes como estaba", async () => {
  const before = await load();
  await withEntry("Gimnasio", (tx, entry) => payEntry(tx, entry, payment(75)));
  await withEntry("Gimnasio", undoEntry);
  expect(await load()).toEqual(before);

  await withEntry("Gimnasio", skipEntry);
  expect((await load()).expenses).toBe(0);
  await withEntry("Gimnasio", undoEntry);
  expect(await load()).toEqual(before);
  // Sigue los cambios de precio, como cualquier mes pendiente.
  await run((tx) => setRecurringAmount(tx, gymId, 90, MONTH));
  expect((await load()).expenses).toBe(90);
});

test("el valor de un solo mes se conserva al pagar y deshacer", async () => {
  await withEntry("Gimnasio", (tx, entry) => setMonthAmount(tx, entry, 100));
  const before = await load();
  expect(before.expenses).toBe(100);
  await withEntry("Gimnasio", (tx, entry) => payEntry(tx, entry, payment(95)));
  await withEntry("Gimnasio", undoEntry);
  expect(await load()).toEqual(before);

  // Volver al valor de siempre quita el cambio.
  await withEntry("Gimnasio", (tx, entry) => setMonthAmount(tx, entry, 80));
  expect((await load()).entries[0].id).toBeNull();
});

test("recibir el salario con otro valor y deshacerlo", async () => {
  const before = await load();
  const receive = (amount: number) =>
    run((tx) => receiveIncome(tx, before.incomes[0], payment(amount)));
  expect(await receive(990)).toBe(true);
  expect(await receive(1_000)).toBe(false);
  const view = await load();
  expect(view.income).toBe(990);
  await run((tx) => undoIncome(tx, view.incomes[0]));
  expect(await load()).toEqual(before);
});

test("gastos sueltos e ingresos extra", async () => {
  await run(async (tx) => {
    const shared = { month: MONTH, dueOn: null };
    await createEntry(tx, {
      ...shared,
      name: "Mercado",
      amount: 50,
      paidOn: "2030-03-02",
    });
    await createEntry(tx, {
      ...shared,
      name: "Regalo",
      amount: 30,
      paidOn: null,
    });
    await createIncome(tx, {
      month: MONTH,
      name: "Venta",
      amount: 200,
      receivedOn: "2030-03-02",
    });
  });
  await withEntry("Mercado", (tx, entry) =>
    correctPayment(tx, entry, { ...payment(45), name: "Mercado grande" }),
  );
  await withEntry("Regalo", (tx, entry) =>
    correctPending(tx, entry, {
      name: "Regalo",
      amount: 35,
      dueOn: "2030-03-20",
    }),
  );
  expect(await load()).toMatchObject({
    income: 1_200,
    expenses: 80 + 45 + 35,
    available: 200 - 45,
  });
  // Un gasto suelto deshecho queda pendiente, no desaparece.
  await withEntry("Mercado grande", undoEntry);
  const [loose] = (await load()).entries;
  expect(loose).toMatchObject({ status: "pending", actualAmount: null });
});

test("cambiar el valor nunca borra un pago hecho a la vez", async () => {
  await withEntry("Gimnasio", (tx, entry) => setMonthAmount(tx, entry, 100));
  // La pantalla tenía el gasto pendiente, y mientras tanto se pagó.
  const [stale] = (await load()).entries;
  await withEntry("Gimnasio", (tx, entry) => payEntry(tx, entry, payment(95)));
  await run((tx) => setMonthAmount(tx, stale, 80));
  await run((tx) => setAmountFrom(tx, stale, 90));
  expect((await load()).entries).toMatchObject([
    { status: "paid", actualAmount: 95 },
  ]);
});

test("un valor nuevo desde un mes reemplaza el que tenía solo ese mes", async () => {
  const expensesIn = async (month: string) =>
    (await run((tx) => loadMonth(tx, month))).expenses;
  await withEntry("Gimnasio", (tx, entry) => setMonthAmount(tx, entry, 100));
  await withEntry("Gimnasio", (tx, entry) => setAmountFrom(tx, entry, 90));
  expect(await expensesIn("2030-02-01")).toBe(80);
  expect(await expensesIn(MONTH)).toBe(90);
  expect(await expensesIn("2030-04-01")).toBe(90);
});

test("cambiar el salario solo un mes, o desde ese mes", async () => {
  const incomeIn = async (month: string) =>
    (await run((tx) => loadMonth(tx, month))).income;
  const change = async (
    work: typeof setSalaryForMonth | typeof setSalaryFrom,
    amount: number,
  ) => {
    const [salary] = (await load()).incomes;
    await run((tx) => work(tx, salary, amount));
  };
  await change(setSalaryForMonth, 700);
  expect(await incomeIn(MONTH)).toBe(700);
  expect(await incomeIn("2030-04-01")).toBe(1_000);
  await change(setSalaryFrom, 1_200);
  expect(await incomeIn("2030-02-01")).toBe(1_000);
  expect(await incomeIn(MONTH)).toBe(1_200);
  expect(await incomeIn("2030-04-01")).toBe(1_200);
});

test("pagar varios a la vez es todo o nada", async () => {
  await run((tx) =>
    createRecurring(tx, {
      name: "Internet",
      groupName: null,
      startsOn: "2030-01-01",
      endsOn: null,
      amount: 50,
    }),
  );
  const before = await load();
  const payAll = () =>
    run((tx) =>
      payEntries(
        tx,
        before.entries.map((entry) => ({ entry, amount: entry.plannedAmount })),
        "2030-03-10",
      ),
    );
  // Uno del grupo se paga antes, desde otro sitio: no se paga ninguno más.
  await withEntry("Internet", (tx, entry) => payEntry(tx, entry, payment(45)));
  await expect(payAll()).rejects.toThrow("Internet ya estaba pagado");
  expect((await load()).available).toBe(-45);

  await withEntry("Internet", undoEntry);
  await payAll();
  expect((await load()).available).toBe(-130);
});
