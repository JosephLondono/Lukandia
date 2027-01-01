import { expect, test } from "bun:test";
import { planByAmount } from "./goals";
import { monthOverview } from "./month-overview";
import { type Entry, type Finances, monthView } from "./month-view";
import {
  leftoverByMonth,
  planTable,
  shortMonths,
  withSimulation,
} from "./plan-table";

const entry = (id: string, month: string, changes: Partial<Entry>): Entry => ({
  id,
  name: id,
  month,
  plannedAmount: 0,
  actualAmount: null,
  status: "pending",
  goalId: null,
  recurringExpenseId: null,
  dueOn: null,
  paidOn: null,
  ...changes,
});

const rent = {
  id: "rent",
  name: "Arriendo",
  groupName: null,
  startsOn: "2030-01-01",
  endsOn: null,
  amounts: [
    { amount: 900, effectiveFrom: "2030-01-01" },
    { amount: 1_000, effectiveFrom: "2030-03-01" },
  ],
};

const finances: Finances = {
  salaryRates: [{ monthlyAmount: 3_000, effectiveFrom: "2030-01-01" }],
  recurring: [rent, { ...rent, id: "gym", name: "Gimnasio" }],
  incomes: [],
  entries: [
    entry("a", "2030-01-01", {
      recurringExpenseId: "rent",
      plannedAmount: 900,
      actualAmount: 850,
      status: "paid",
      paidOn: "2030-01-05",
    }),
    entry("b", "2030-02-01", {
      recurringExpenseId: "gym",
      plannedAmount: 900,
      status: "skipped",
    }),
    entry("c", "2030-02-01", { goalId: "phone", plannedAmount: 500 }),
    entry("d", "2030-02-01", { goalId: "phone", plannedAmount: 200 }),
    entry("e", "2030-02-01", { name: "Mercado", plannedAmount: 100 }),
    entry("f", "2030-03-01", { name: "mercado", plannedAmount: 120 }),
  ],
};
const goals = [{ id: "phone", name: "Celular" }];
const table = planTable(finances, goals, "2030-02-01", 3);

test("los totales son iguales a los de la pantalla Mes", () => {
  table.months.forEach((month, i) => {
    const { view, accumulated } = monthOverview(finances, month, month);
    expect(table.income[i]).toBe(view.income);
    expect(table.expenses[i]).toBe(view.expenses);
    expect(table.leftover[i]).toBe(view.leftover);
    expect(table.accumulated[i]).toBe(accumulated?.amount ?? null);
    const [income, ...rest] = table.sections.map((s) => s.totals[i]);
    expect(income).toBe(view.income);
    expect(rest.reduce((a, b) => a + b)).toBe(view.expenses);
  });
});

test("una fila por cada cosa, con su valor de cada mes", () => {
  const rows = table.sections.map(({ kind, rows }) => [
    kind,
    ...rows.map((row) => [row.name, ...row.cells.map((c) => c.amount)]),
  ]);
  expect(rows).toEqual([
    ["income", ["Salario", 3_000, 3_000, 3_000]],
    ["fixed", ["Arriendo", 900, 1_000, 1_000], ["Gimnasio", 0, 1_000, 1_000]],
    ["goal", ["Celular", 700, 0, 0]],
    ["loose", ["Mercado", 100, 120, 0]],
  ]);
  expect(table.sections[2].rows[0].cells[0].items).toHaveLength(2);
  // Lo omitido se ve, aunque valga cero.
  expect(table.sections[1].rows[1].cells[0].items).toHaveLength(1);
});

test("antes del primer mes con datos no hay acumulado", () => {
  const early = planTable(finances, goals, "2029-12-01", 2);
  // Enero: 3.000 − 850 − 900
  expect(early.accumulated).toEqual([null, 1_250]);
});

test("simular baja el sobrante sin tocar la tabla original", () => {
  const before = structuredClone(table);
  const plan = planByAmount(2_500, "2030-01-01", 1_000);
  const simulated = withSimulation(table, plan);
  expect(simulated.simulated).toEqual([1_000, 500, 0]);
  const lower = (list: (number | null)[], by: number[]) =>
    list.map((amount, i) => (amount ?? 0) - by[i]);
  expect(simulated.leftover).toEqual(lower(table.leftover, [1_000, 500, 0]));
  // Enero no se ve en la tabla, pero también cuenta en el acumulado.
  expect(simulated.accumulated).toEqual(
    lower(table.accumulated, [2_000, 2_500, 2_500]),
  );
  expect(table).toEqual(before);
});

test("avisa en qué meses no alcanza un plan", () => {
  const leftovers = leftoverByMonth(finances, "2030-01-01", 4);
  expect(leftovers["2030-02-01"]).toBe(
    monthView(finances, "2030-02-01").leftover,
  );
  // Sobran 1.250, 1.300, 880 y 1.000.
  const plan = planByAmount(3_600, "2030-01-01", 900);
  expect(shortMonths(plan, leftovers)).toEqual(["2030-03-01"]);
});
