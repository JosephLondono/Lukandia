import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";
import { saveRecurringEntry } from "../../src/data/entries";
import {
  correctSalary,
  listSalaryRates,
  setSalary,
} from "../../src/data/incomes";
import { loadMonth } from "../../src/data/month";
import {
  createRecurring,
  deleteRecurring,
  deleteRecurringAmount,
  endRecurring,
  listRecurring,
  setRecurringAmount,
  updateRecurring,
} from "../../src/data/recurring";
import { runAsUser, type Transaction } from "../../src/data/run-as-user";
import { connectAdmin, connectApp, rejection } from "./helpers";

const { sql: app, db } = connectApp();
const admin = connectAdmin();
const user = crypto.randomUUID();
const run = <T>(work: (tx: Transaction) => Promise<T>) =>
  runAsUser(db, user, work);
const expensesOf = async (month: string) =>
  (await run((tx) => loadMonth(tx, month))).expenses;

const details = {
  name: "Gimnasio",
  groupName: null,
  startsOn: "2030-03-01",
  endsOn: null,
};
let id = "";

const save = (month: string, status: "paid" | "skipped") =>
  run((tx) =>
    saveRecurringEntry(tx, {
      recurringExpenseId: id,
      month,
      name: "Gimnasio",
      plannedAmount: 80,
      status,
      ...(status === "paid" && { actualAmount: 80, paidOn: month }),
    }),
  );

beforeAll(async () => {
  await admin`insert into auth.users (id, email)
    values (${user}, ${`${user}@lukandia.test`})`;
});
beforeEach(async () => {
  await admin`delete from public.entries where user_id = ${user}`;
  await admin`delete from public.recurring_expenses where user_id = ${user}`;
  id = await run((tx) => createRecurring(tx, { ...details, amount: 80 }));
});
afterAll(async () => {
  await admin`delete from auth.users where id = ${user}`;
  await Promise.all([app.end(), admin.end()]);
});

describe("gastos fijos", () => {
  test("un grupo que ya existe se reutiliza, sin importar mayúsculas", async () => {
    const groups = await run(async (tx) => {
      const add = (groupName: string) =>
        createRecurring(tx, { ...details, groupName, amount: 1 });
      await add("Mercado");
      const second = await add(" mercado ");
      await updateRecurring(tx, id, { ...details, groupName: "MERCADO" });
      const before = (await listRecurring(tx)).map((e) => e.groupName);
      await updateRecurring(tx, second, { ...details, groupName: "Otro" });
      await updateRecurring(tx, second, { ...details, groupName: "otro" });
      const after = (await listRecurring(tx)).find((e) => e.id === second);
      return [...before, after?.groupName];
    });
    // El último no tenía más gastos en su grupo: se puede reescribir.
    expect(groups).toEqual(["Mercado", "Mercado", "Mercado", "otro"]);
  });

  test("terminar quita lo pendiente posterior y conserva lo pagado", async () => {
    await save("2030-05-01", "paid");
    await save("2030-06-01", "skipped");
    await run((tx) => endRecurring(tx, id, "2030-04-01"));
    expect(await expensesOf("2030-04-01")).toBe(80);
    expect(await expensesOf("2030-05-01")).toBe(80);
    const june = await run((tx) => loadMonth(tx, "2030-06-01"));
    expect(june.entries).toEqual([]);
  });

  test("no puede terminar antes de empezar", async () => {
    expect(
      await rejection(run((tx) => endRecurring(tx, id, "2030-02-01"))),
    ).toBe("recurring_expenses_dates_valid");
  });

  test("si empieza antes, el primer valor cubre los meses nuevos", async () => {
    await run((tx) =>
      updateRecurring(tx, id, { ...details, startsOn: "2030-01-01" }),
    );
    expect(await expensesOf("2030-01-01")).toBe(80);
  });

  test("quitar un cambio devuelve el valor anterior, y el primero se queda", async () => {
    await run((tx) => setRecurringAmount(tx, id, 90, "2030-05-01"));
    expect(await expensesOf("2030-05-01")).toBe(90);
    await run(async (tx) => {
      await deleteRecurringAmount(tx, id, "2030-05-01");
      await deleteRecurringAmount(tx, id, "2030-03-01");
    });
    expect(await expensesOf("2030-05-01")).toBe(80);
  });

  test("se borra si no tiene pagos; con pagos, no cambia nada", async () => {
    await save("2030-03-01", "paid");
    await save("2030-04-01", "skipped");
    expect(await rejection(run((tx) => deleteRecurring(tx, id)))).toBe(
      "entries_recurring_expense_fk",
    );
    expect(await expensesOf("2030-04-01")).toBe(0);

    await admin`delete from public.entries
      where user_id = ${user} and status = 'paid'`;
    await run((tx) => deleteRecurring(tx, id));
    expect(await run((tx) => listRecurring(tx))).toEqual([]);
  });
});

test("corregir un salario no permite repetir la fecha de otro", async () => {
  await run(async (tx) => {
    await setSalary(tx, { monthlyAmount: 1, effectiveFrom: "2030-01-01" });
    await setSalary(tx, { monthlyAmount: 2, effectiveFrom: "2030-02-01" });
  });
  const [first] = await run((tx) => listSalaryRates(tx));
  const correct = (effectiveFrom: string) =>
    run((tx) =>
      correctSalary(tx, first.id, { monthlyAmount: 5, effectiveFrom }),
    );
  expect(await rejection(correct("2030-02-01"))).toBe(
    "salary_rates_one_per_date",
  );
  await correct("2030-01-15");
  const rates = await run((tx) => listSalaryRates(tx));
  expect(rates.map((r) => [r.effectiveFrom, r.monthlyAmount])).toEqual([
    ["2030-01-15", 5],
    ["2030-02-01", 2],
  ]);
});
