import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { eq, sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import { createEntry, saveRecurringEntry } from "../../src/data/entries";
import { createGoal, listGoals } from "../../src/data/goals";
import { setSalary } from "../../src/data/incomes";
import { loadMonth } from "../../src/data/month";
import { createRecurring, setRecurringAmount } from "../../src/data/recurring";
import { runAsUser, type Transaction } from "../../src/data/run-as-user";
import {
  entries,
  goals,
  incomes,
  recurringAmounts,
  recurringExpenses,
  salaryRates,
} from "../../src/data/schema";
import { planInstallments } from "../../src/domain/goals";
import { connectAdmin, connectApp, rejection } from "./helpers";

const { sql: app, db } = connectApp();
const admin = connectAdmin();
const ana = crypto.randomUUID();
const luis = crypto.randomUUID();
const MONTH = "2030-03-01";

const as = <T>(user: string, work: (tx: Transaction) => Promise<T>) =>
  runAsUser(db, user, work);
const tables: Record<string, PgTable> = {
  salary_rates: salaryRates,
  incomes,
  recurring_expenses: recurringExpenses,
  recurring_amounts: recurringAmounts,
  goals,
  entries,
};

const income = {
  month: MONTH,
  kind: "extra" as const,
  name: "Venta",
  plannedAmount: 10,
};
const entry = { month: MONTH, name: "Mercado", plannedAmount: 10 };
const paid = { actualAmount: 10, status: "paid", paidOn: MONTH } as const;

let goalId = "";
let gymId = "";

beforeAll(async () => {
  for (const id of [ana, luis]) {
    await admin`insert into auth.users (id, email)
      values (${id}, ${`${id}@lukandia.test`})`;
  }
  await as(ana, async (tx) => {
    await setSalary(tx, { monthlyAmount: 1_000, effectiveFrom: "2030-01-01" });
    await tx.insert(incomes).values(income);
    gymId = await createRecurring(tx, {
      name: "Gimnasio",
      groupName: null,
      endsOn: null,
      startsOn: "2030-01-01",
      amount: 80,
    });
    goalId = await createGoal(
      tx,
      { kind: "debt", name: "Préstamo", targetAmount: 300 },
      planInstallments(300, MONTH, 3),
    );
  });
});

afterAll(async () => {
  await admin`delete from auth.users where id in (${ana}, ${luis})`;
  await Promise.all([app.end(), admin.end()]);
});

describe("seguridad por usuario", () => {
  test.each(Object.keys(tables))("%s: nadie toca lo de otro", async (name) => {
    const table = tables[name];
    expect(
      (await as(ana, (tx) => tx.select().from(table))).length,
    ).toBeTruthy();
    await as(luis, async (tx) => {
      const id = sql.identifier(name);
      expect(await tx.select().from(table)).toHaveLength(0);
      const updated = await tx.execute(
        sql`update ${id} set created_at = now() returning id`,
      );
      expect(updated).toHaveLength(0);
      const deleted = await tx.execute(sql`delete from ${id} returning id`);
      expect(deleted).toHaveLength(0);
    });
    expect(
      (await as(ana, (tx) => tx.select().from(table))).length,
    ).toBeTruthy();
  });

  test("no se crean ni se traspasan datos a nombre de otro", async () => {
    const forAna = { userId: ana };
    const attempts: ((tx: Transaction) => Promise<unknown>)[] = [
      (tx) =>
        tx.insert(salaryRates).values({
          ...forAna,
          monthlyAmount: 1,
          effectiveFrom: "2031-01-01",
        }),
      (tx) => tx.insert(incomes).values({ ...income, ...forAna }),
      (tx) =>
        tx
          .insert(recurringExpenses)
          .values({ ...forAna, name: "x", startsOn: MONTH }),
      (tx) =>
        tx.insert(recurringAmounts).values({
          ...forAna,
          recurringExpenseId: gymId,
          amount: 1,
          effectiveFrom: "2031-01-01",
        }),
      (tx) =>
        tx
          .insert(goals)
          .values({ ...forAna, kind: "debt", name: "x", targetAmount: 1 }),
      (tx) => tx.insert(entries).values({ ...entry, ...forAna }),
    ];
    for (const attempt of attempts) {
      expect(await rejection(as(luis, attempt))).toBe("42501");
    }
    expect(
      await rejection(
        as(ana, (tx) => tx.update(incomes).set({ userId: luis })),
      ),
    ).toBe("42501");
  });

  test("un registro no puede apuntar a una meta o gasto fijo de otro", async () => {
    const add = (values: Partial<typeof entries.$inferInsert>) =>
      rejection(
        as(luis, (tx) => tx.insert(entries).values({ ...entry, ...values })),
      );
    expect(await add({ goalId })).toBe("entries_goal_fk");
    expect(await add({ recurringExpenseId: gymId })).toBe(
      "entries_recurring_expense_fk",
    );
    expect(
      await rejection(
        as(luis, (tx) => setRecurringAmount(tx, gymId, 1, "2031-01-01")),
      ),
    ).toBe("recurring_amounts_expense_fk");
  });

  test("todas las tablas tienen RLS, una regla y solo los permisos necesarios", async () => {
    const rows = await admin`
      select c.relname as name, c.relrowsecurity as rls,
        (select count(*)::int from pg_policy where polrelid = c.oid) as policies,
        has_table_privilege('anon', c.oid,
          'select, insert, update, delete, truncate, references, trigger') as anon,
        has_table_privilege('authenticated', c.oid,
          'truncate, references, trigger') as extra
      from pg_class c
      where c.relnamespace = 'public'::regnamespace
        and c.relkind in ('r', 'p', 'v', 'm', 'f')
        and c.relname not in ('role_probe', 'rls_probe')`;
    expect(rows.map((row) => row.name).sort()).toEqual(
      Object.keys(tables).sort(),
    );
    for (const row of rows) {
      expect(row).toMatchObject({
        rls: true,
        policies: 1,
        anon: false,
        extra: false,
      });
    }
  });
});

describe("reglas de la base", () => {
  const insert = (table: PgTable, values: Record<string, unknown>) =>
    rejection(as(ana, (tx) => tx.insert(table).values(values as never)));

  test.each([
    [{ plannedAmount: -1 }, "entries_planned_valid"],
    [{ ...paid, actualAmount: -1 }, "entries_actual_valid"],
    [{ month: "2030-03-02" }, "entries_month_valid"],
    [{ name: "  " }, "entries_name_valid"],
    [{ status: "paid" }, "entries_paid_has_amount"],
    [{ status: "paid", actualAmount: 10 }, "entries_paid_has_amount"],
    [{ actualAmount: 10 }, "entries_paid_has_amount"],
    [{ paidOn: MONTH }, "entries_paid_has_amount"],
    [{ status: "skipped" }, "entries_only_recurring_is_skipped"],
  ])("rechaza el gasto %j", async (changes, rule) => {
    expect(await insert(entries, { ...entry, ...changes })).toBe(rule);
  });

  test.each([
    [{ plannedAmount: -1 }, "incomes_planned_valid"],
    [{ month: "2030-03-15" }, "incomes_month_valid"],
    [{ status: "received" }, "incomes_received_has_amount"],
    [{ actualAmount: 10 }, "incomes_received_has_amount"],
  ])("rechaza el ingreso %j", async (changes, rule) => {
    expect(await insert(incomes, { ...income, ...changes })).toBe(rule);
  });

  test("rechaza montos y fechas inválidos en lo demás", async () => {
    expect(
      await insert(goals, { kind: "debt", name: "x", targetAmount: 0 }),
    ).toBe("goals_target_valid");
    expect(
      await insert(salaryRates, {
        monthlyAmount: -1,
        effectiveFrom: "2031-01-01",
      }),
    ).toBe("salary_rates_amount_valid");
    expect(
      await insert(recurringAmounts, {
        recurringExpenseId: gymId,
        amount: -1,
        effectiveFrom: "2031-01-01",
      }),
    ).toBe("recurring_amounts_amount_valid");
    expect(
      await insert(recurringExpenses, {
        name: "x",
        startsOn: "2030-02-01",
        endsOn: "2030-01-31",
      }),
    ).toBe("recurring_expenses_dates_valid");
  });

  test("un gasto no puede venir de una meta y de un gasto fijo", async () => {
    expect(
      await insert(entries, { ...entry, goalId, recurringExpenseId: gymId }),
    ).toBe("entries_one_origin");
  });

  test("un solo salario y un solo registro de cada gasto fijo por mes", async () => {
    const twice = (table: PgTable, values: Record<string, unknown>) =>
      rejection(
        as(ana, (tx) => tx.insert(table).values([values, values] as never)),
      );
    expect(await twice(incomes, { ...income, kind: "salary" })).toBe(
      "incomes_one_salary_per_month",
    );
    expect(await twice(entries, { ...entry, recurringExpenseId: gymId })).toBe(
      "entries_one_per_recurring_and_month",
    );
  });

  test("lo que tiene pagos no se borra", async () => {
    await as(ana, async (tx) => {
      await saveRecurringEntry(tx, {
        ...entry,
        ...paid,
        name: "Gimnasio",
        month: "2030-01-01",
        recurringExpenseId: gymId,
      });
    });
    expect(
      await rejection(
        as(ana, (tx) => tx.delete(goals).where(eq(goals.id, goalId))),
      ),
    ).toBe("entries_goal_fk");
    expect(
      await rejection(
        as(ana, (tx) =>
          tx.delete(recurringExpenses).where(eq(recurringExpenses.id, gymId)),
        ),
      ),
    ).toBe("entries_recurring_expense_fk");
  });
});

describe("consultas", () => {
  test("la conexión no recuerda tipos de la base, que cambian al recrearla", async () => {
    const [row] = await app`select '{a,b}'::text[] as list`;
    expect(row?.list).toBe("{a,b}");
  });

  test("subir un gasto fijo no cambia el mes pagado", async () => {
    const before = { ...entry, name: "Plan", recurringExpenseId: "" };
    await as(luis, async (tx) => {
      before.recurringExpenseId = await createRecurring(tx, {
        name: "Plan",
        groupName: null,
        endsOn: null,
        startsOn: "2030-01-01",
        amount: 2_000,
      });
      await setSalary(tx, {
        monthlyAmount: 9_000,
        effectiveFrom: "2030-01-01",
      });
      await saveRecurringEntry(tx, {
        ...before,
        plannedAmount: 2_000,
        actualAmount: 2_000,
        status: "paid",
        paidOn: MONTH,
      });
      await setRecurringAmount(tx, before.recurringExpenseId, 2_100, MONTH);
      await createEntry(tx, entry);
    });
    const load = (month: string) => as(luis, (tx) => loadMonth(tx, month));
    expect((await load("2030-02-01")).expenses).toBe(2_000);
    expect(await load(MONTH)).toMatchObject({
      income: 9_000,
      expenses: 2_010,
      leftover: 6_990,
      available: -2_000,
    });
    expect((await load("2030-04-01")).expenses).toBe(2_100);
  });

  test("pagar dos veces el mismo gasto fijo deja un solo registro", async () => {
    await as(ana, async (tx) => {
      const pay = (actualAmount: number) =>
        saveRecurringEntry(tx, {
          ...entry,
          ...paid,
          actualAmount,
          month: "2030-06-01",
          recurringExpenseId: gymId,
        });
      await pay(80);
      await pay(75);
      const { entries: saved } = await loadMonth(tx, "2030-06-01");
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({ actualAmount: 75, status: "paid" });
    });
  });

  test("una meta se guarda con su plan", async () => {
    const [goal] = await as(ana, (tx) => listGoals(tx));
    expect(goal.installments.map((i) => [i.month, i.plannedAmount])).toEqual([
      ["2030-03-01", 100],
      ["2030-04-01", 100],
      ["2030-05-01", 100],
    ]);
  });

  test("borrar un usuario borra todos sus datos", async () => {
    const eva = crypto.randomUUID();
    await admin`insert into auth.users (id, email)
      values (${eva}, ${`${eva}@lukandia.test`})`;
    await as(eva, async (tx) => {
      await setSalary(tx, { monthlyAmount: 1, effectiveFrom: MONTH });
      await tx.insert(incomes).values(income);
      const id = await createRecurring(tx, {
        name: "x",
        groupName: null,
        endsOn: null,
        startsOn: MONTH,
        amount: 1,
      });
      await saveRecurringEntry(tx, {
        ...entry,
        ...paid,
        recurringExpenseId: id,
      });
      await createGoal(
        tx,
        { kind: "saving", name: "x", targetAmount: 2 },
        planInstallments(2, MONTH, 2),
      );
    });
    await admin`delete from auth.users where id = ${eva}`;
    for (const name of Object.keys(tables)) {
      const rows = await admin`
        select id from ${admin(name)} where user_id = ${eva}`;
      expect(rows).toHaveLength(0);
    }
  });
});
