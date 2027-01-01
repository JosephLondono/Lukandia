import { describe, expect, test } from "bun:test";
import { isLate, monthOverview, toLines } from "./month-overview";
import type { Entry, Finances } from "./month-view";

const NOW = "2030-03-01";

const entry = (name: string, changes: Partial<Entry> = {}): Entry => ({
  id: name,
  name,
  month: NOW,
  plannedAmount: 100,
  actualAmount: null,
  status: "pending",
  goalId: null,
  recurringExpenseId: null,
  dueOn: null,
  paidOn: null,
  ...changes,
});

const fixed = (name: string, groupName: string | null, amount: number) => ({
  id: name,
  name,
  groupName,
  startsOn: "2030-01-01",
  endsOn: null,
  amounts: [{ amount, effectiveFrom: "2030-01-01" }],
});

const finances: Finances = {
  salaryRates: [{ monthlyAmount: 3_000_000, effectiveFrom: "2030-01-01" }],
  incomes: [
    {
      id: "venta",
      kind: "extra",
      name: "Venta",
      month: NOW,
      plannedAmount: 250_000,
      actualAmount: 250_000,
      status: "received",
      receivedOn: "2030-03-02",
    },
  ],
  recurring: [
    fixed("Arriendo", null, 900_000),
    fixed("Luz", "Servicios", 110_000),
    fixed("Internet", "servicios", 90_000),
  ],
  entries: [
    ...["2030-01-01", "2030-02-01"].map((month) =>
      entry(`Arriendo ${month}`, {
        month,
        recurringExpenseId: "Arriendo",
        plannedAmount: 900_000,
        actualAmount: 900_000,
        status: "paid",
        paidOn: month,
      }),
    ),
    entry("Mercado", {
      plannedAmount: 400_000,
      actualAmount: 385_000,
      status: "paid",
      paidOn: "2030-03-03",
    }),
  ],
};

describe("monthOverview", () => {
  test("coincide con un mes calculado a mano", () => {
    const { view } = monthOverview(finances, NOW, NOW);
    // 3.000.000 + 250.000
    expect(view.income).toBe(3_250_000);
    // 900.000 + 110.000 + 90.000 + 385.000
    expect(view.expenses).toBe(1_485_000);
    expect(view.leftover).toBe(1_765_000);
    // 250.000 recibidos − 385.000 pagados
    expect(view.available).toBe(-135_000);
  });

  test("el acumulado suma desde el primer mes con datos", () => {
    const { accumulated } = monthOverview(finances, NOW, NOW);
    // Enero y febrero: 3.000.000 − 1.100.000 cada uno.
    expect(accumulated).toEqual({
      since: "2030-01-01",
      amount: 1_900_000 * 2 + 1_765_000,
    });
    expect(monthOverview(finances, "2029-12-01", NOW).accumulated).toBeNull();
  });

  test("avisa de otros meses pasados con pendientes, no del actual", () => {
    expect(monthOverview(finances, NOW, NOW).overdue).toEqual([
      { month: "2030-01-01", count: 2 },
      { month: "2030-02-01", count: 2 },
    ]);
    expect(monthOverview(finances, "2030-01-01", NOW).overdue).toEqual([
      { month: "2030-02-01", count: 2 },
    ]);
  });

  test("sin datos no hay acumulado ni atrasos", () => {
    const empty = { salaryRates: [], incomes: [], recurring: [], entries: [] };
    expect(monthOverview(empty, NOW, NOW)).toMatchObject({
      accumulated: null,
      overdue: [],
    });
  });
});

test("los grupos son una línea, y primero va lo que vence antes", () => {
  const lines = toLines(
    [
      entry("Arriendo", { recurringExpenseId: "Arriendo" }),
      entry("Luz", { recurringExpenseId: "Luz" }),
      entry("Internet", { recurringExpenseId: "Internet" }),
      entry("Regalo", { dueOn: "2030-03-20" }),
      entry("Multa", { dueOn: "2030-03-05" }),
    ],
    finances.recurring,
  );
  expect(
    lines.map((line) => [line.group, line.entries.map((e) => e.name)]),
  ).toEqual([
    [null, ["Multa"]],
    [null, ["Regalo"]],
    [null, ["Arriendo"]],
    ["Servicios", ["Internet", "Luz"]],
  ]);
  expect(lines[3].total).toBe(200);
});

test("un pendiente se atrasa al pasar su fecha o su mes", () => {
  const today = "2030-03-10";
  expect(isLate(entry("a", { dueOn: "2030-03-09" }), today)).toBe(true);
  expect(isLate(entry("a", { dueOn: today }), today)).toBe(false);
  expect(isLate(entry("a"), today)).toBe(false);
  expect(isLate(entry("a", { month: "2030-02-01" }), today)).toBe(true);
  const paid = entry("a", { month: "2030-02-01", status: "paid" });
  expect(isLate(paid, today)).toBe(false);
});
