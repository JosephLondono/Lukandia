import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import {
  cancelGoal,
  changeGoalInstallment,
  createGoal,
  deleteGoal,
  finishPurchase,
  type Goal,
  listGoals,
  payGoalInstallment,
  postponeGoalInstallment,
  undoGoalPayment,
  updateGoal,
} from "../../src/data/goals";
import { loadMonth } from "../../src/data/month";
import { runAsUser, type Transaction } from "../../src/data/run-as-user";
import {
  type GoalKind,
  planInstallments,
  type ShortfallStrategy,
} from "../../src/domain/goals";
import { connectAdmin, connectApp, rejection } from "./helpers";

const first = connectApp();
const second = connectApp();
const admin = connectAdmin();
const user = crypto.randomUUID();
const NEXT = "2030-02-01";

const run = <T>(work: (tx: Transaction) => Promise<T>, { db } = first) =>
  runAsUser(db, user, work);
const load = async () => (await run(listGoals))[0];
const plan = ({ installments }: Goal) =>
  installments.map((i) => [
    i.month.slice(5, 7),
    i.actualAmount ?? i.plannedAmount,
    i.status,
  ]);
const create = (total: number, months: number, kind: GoalKind = "debt") =>
  run((tx) =>
    createGoal(
      tx,
      { kind, name: "Meta", targetAmount: total },
      planInstallments(total, "2030-01-01", months),
    ),
  );
const pay = (
  goal: Goal,
  index: number,
  amount: number,
  strategy: ShortfallStrategy = "new-month",
  connection = first,
) =>
  run(
    (tx) =>
      payGoalInstallment(
        tx,
        goal.id,
        goal.installments[index].id ?? "",
        { amount, on: "2030-01-10" },
        strategy,
        NEXT,
      ),
    connection,
  );
/** Los pendientes tal como los manda la pantalla. */
const snapshot = (goal: Goal) =>
  goal.installments
    .filter((i) => i.status === "pending")
    .map((i) => ({ id: i.id, month: i.month, amount: i.plannedAmount }));

beforeAll(async () => {
  await admin`insert into auth.users (id, email)
    values (${user}, ${`${user}@lukandia.test`})`;
});
beforeEach(async () => {
  await admin`delete from public.entries where user_id = ${user}`;
  await admin`delete from public.goals where user_id = ${user}`;
});
afterAll(async () => {
  await admin`delete from auth.users where id = ${user}`;
  await Promise.all([first.sql.end(), second.sql.end(), admin.end()]);
});

test("pagar menos crea un mes nuevo, y se ve igual en Mes y en Metas", async () => {
  await create(500_000, 2);
  await pay(await load(), 0, 100_000);
  expect(plan(await load())).toEqual([
    ["01", 100_000, "paid"],
    ["02", 250_000, "pending"],
    ["03", 150_000, "pending"],
  ]);
  const expenses = await run(async (tx) => {
    const months = [];
    for (const month of ["2030-01-01", "2030-02-01", "2030-03-01"]) {
      months.push((await loadMonth(tx, month)).expenses);
    }
    return months;
  });
  expect(expenses).toEqual([100_000, 250_000, 150_000]);
});

test("deshacer devuelve el plan exacto, sin importar cómo se reacomodó", async () => {
  await create(1_000, 4);
  const before = await load();
  for (const [amount, strategy] of [
    [100, "new-month"],
    [100, "next"],
    [100, "spread"],
    [600, "new-month"],
    [1_000, "new-month"],
  ] as const) {
    const original = await load();
    await pay(original, 0, amount, strategy);
    const paidId = original.installments[0].id ?? "";
    await run((tx) =>
      undoGoalPayment(tx, original.id, paidId, NEXT, snapshot(original)),
    );
    const after = await load();
    expect(plan(after)).toEqual(plan(before));
    expect(after.status).toBe("active");
  }
});

test("una deuda termina sola al completarse y se reabre al deshacer", async () => {
  await create(300, 1);
  const goal = await load();
  await pay(goal, 0, 300);
  expect((await load()).status).toBe("done");
  const paidId = goal.installments[0].id ?? "";
  await run((tx) => undoGoalPayment(tx, goal.id, paidId, NEXT, null));
  expect(await load()).toEqual(goal);
});

test("dos pagos a la vez del mismo abono cuentan una sola vez", async () => {
  await create(500, 2);
  const goal = await load();
  const results = await Promise.allSettled([
    pay(goal, 0, 100, "new-month", first),
    pay(goal, 0, 100, "new-month", second),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([
    "fulfilled",
    "rejected",
  ]);
  expect(plan(await load()).map(([, amount]) => amount)).toEqual([
    100, 250, 150,
  ]);
});

test("un error a mitad de un pago no deja cambios a medias", async () => {
  await create(500, 2);
  const before = await load();
  const broken = run(async (tx) => {
    const [item] = before.installments;
    const payment = { amount: 100, on: "2030-01-10" };
    await payGoalInstallment(
      tx,
      before.id,
      item.id ?? "",
      payment,
      "new-month",
      NEXT,
    );
    throw new Error("se cortó");
  });
  await expect(broken).rejects.toThrow("se cortó");
  expect(await load()).toEqual(before);
});

test("aplazar, editar y cambiar el total conservan lo pagado", async () => {
  const id = await create(600, 3);
  await pay(await load(), 0, 200);
  const february = (await load()).installments[1].id ?? "";
  await run((tx) => postponeGoalInstallment(tx, id, february, NEXT));
  expect(plan(await load())).toEqual([
    ["01", 200, "paid"],
    ["03", 200, "pending"],
    ["04", 200, "pending"],
  ]);

  const edit = (targetAmount: number, amounts: number[]) =>
    run((tx) =>
      updateGoal(
        tx,
        id,
        { name: "Nueva", targetAmount },
        amounts.map((amount) => ({ id: null, month: "2030-06-01", amount })),
      ),
    );
  await expect(edit(900, [300, 300])).rejects.toThrow("no suman");
  await expect(edit(200, [0])).rejects.toThrow("mayor que cero");
  await edit(900, [300, 400]);
  const goal = await load();
  expect(goal.name).toBe("Nueva");
  expect(goal.installments.every((item) => item.name === "Nueva")).toBe(true);
  // Dos abonos pueden caer en el mismo mes.
  expect(plan(goal)).toEqual([
    ["01", 200, "paid"],
    ["06", 300, "pending"],
    ["06", 400, "pending"],
  ]);
});

test("cancelar quita lo pendiente; borrar solo se puede sin pagos", async () => {
  const id = await create(500, 2);
  await pay(await load(), 0, 250);
  expect(await rejection(run((tx) => deleteGoal(tx, id)))).toBe(
    "entries_goal_fk",
  );
  await run((tx) => cancelGoal(tx, id));
  const cancelled = await load();
  expect(cancelled.status).toBe("cancelled");
  expect(plan(cancelled)).toEqual([["01", 250, "paid"]]);
  const paidId = cancelled.installments[0].id ?? "";
  await expect(
    run((tx) => undoGoalPayment(tx, id, paidId, NEXT, null)),
  ).rejects.toThrow("cerrada");

  await admin`delete from public.entries where user_id = ${user}`;
  await run((tx) => deleteGoal(tx, id));
  expect(await load()).toBeUndefined();
});

test.each([
  ["cuesta más: la diferencia es un gasto del mes", 2_300, 300],
  ["cuesta lo mismo: no hay gasto nuevo", 2_000, 0],
  ["cuesta menos: se corrige el total", 1_800, 0],
])("comprar lo ahorrado, %s", async (_, cost, extra) => {
  const id = await create(2_000, 2, "purchase");
  await pay(await load(), 0, 1_000);
  await pay(await load(), 1, 1_000);
  expect((await load()).status).toBe("active");
  await run((tx) => finishPurchase(tx, id, cost, "2030-03-05", "2030-03-01"));
  expect(await load()).toMatchObject({ status: "done", targetAmount: cost });
  const march = await run((tx) => loadMonth(tx, "2030-03-01"));
  expect(march.expenses).toBe(extra);
});

test("cambiar un abono pendiente reacomoda los demás", async () => {
  const id = await create(600, 3);
  const first = (await load()).installments[0].id ?? "";
  await run((tx) => changeGoalInstallment(tx, id, first, 100, "spread", NEXT));
  expect(plan(await load())).toEqual([
    ["01", 100, "pending"],
    ["02", 250, "pending"],
    ["03", 250, "pending"],
  ]);
});
