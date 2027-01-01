import { describe, expect, test } from "bun:test";
import {
  type Entry,
  type Finances,
  type Income,
  monthView,
} from "./month-view";

const gym = {
  id: "gym",
  name: "Gimnasio",
  groupName: null,
  startsOn: "2030-01-01",
  endsOn: null,
  amounts: [
    { amount: 80_000, effectiveFrom: "2030-01-01" },
    { amount: 90_000, effectiveFrom: "2030-03-01" },
  ],
};

const empty: Finances = {
  salaryRates: [],
  incomes: [],
  recurring: [],
  entries: [],
};

function entry(changes: Partial<Entry>): Entry {
  return {
    id: "e1",
    name: "Mercado",
    month: "2030-03-01",
    plannedAmount: 50_000,
    actualAmount: null,
    status: "pending",
    goalId: null,
    recurringExpenseId: null,
    dueOn: null,
    paidOn: null,
    ...changes,
  };
}

const paidGym = (month: string, amount: number) =>
  entry({
    name: "Gimnasio",
    recurringExpenseId: "gym",
    month,
    plannedAmount: amount,
    actualAmount: amount,
    status: "paid",
    paidOn: month,
  });

const salary = (changes: Partial<Income>): Income => ({
  id: "i1",
  kind: "salary",
  name: "Salario",
  month: "2030-03-01",
  plannedAmount: 1_000_000,
  actualAmount: null,
  status: "pending",
  receivedOn: null,
  ...changes,
});

describe("monthView", () => {
  test("calcula el salario y los gastos fijos que no están guardados", () => {
    const view = monthView(
      {
        ...empty,
        salaryRates: [
          { monthlyAmount: 1_000_000, effectiveFrom: "2030-01-01" },
        ],
        recurring: [gym],
      },
      "2031-06-01",
    );
    expect(view.incomes).toMatchObject([
      { id: null, plannedAmount: 1_000_000 },
    ]);
    expect(view.entries).toMatchObject([{ id: null, plannedAmount: 90_000 }]);
    expect(view.leftover).toBe(910_000);
    expect(view.available).toBe(0);
  });

  test("subir un gasto fijo no cambia un mes ya pagado", () => {
    const finances = {
      ...empty,
      recurring: [gym],
      entries: [paidGym("2030-03-01", 80_000)],
    };
    expect(monthView(finances, "2030-02-01").expenses).toBe(80_000);
    expect(monthView(finances, "2030-03-01").expenses).toBe(80_000);
    expect(monthView(finances, "2030-03-01").entries).toHaveLength(1);
    expect(monthView(finances, "2030-04-01").expenses).toBe(90_000);
  });

  test("un mes pagado se conserva aunque el gasto haya terminado antes", () => {
    const finances = {
      ...empty,
      recurring: [{ ...gym, endsOn: "2030-02-28" }],
      entries: [paidGym("2030-03-01", 80_000)],
    };
    expect(monthView(finances, "2030-03-01").expenses).toBe(80_000);
    expect(monthView(finances, "2030-04-01").entries).toEqual([]);
  });

  test("lo omitido se ve, pero no cuenta ni se vuelve a calcular", () => {
    const skipped = entry({ recurringExpenseId: "gym", status: "skipped" });
    const view = monthView(
      { ...empty, recurring: [gym], entries: [skipped] },
      "2030-03-01",
    );
    expect(view.entries).toEqual([skipped]);
    expect(view.expenses).toBe(0);
  });

  test("el salario guardado manda sobre el calculado", () => {
    const view = monthView(
      {
        ...empty,
        salaryRates: [
          { monthlyAmount: 1_500_000, effectiveFrom: "2030-01-01" },
        ],
        incomes: [
          salary({
            actualAmount: 990_000,
            status: "received",
            receivedOn: "2030-03-30",
          }),
        ],
        entries: [
          entry({
            actualAmount: 40_000,
            status: "paid",
            paidOn: "2030-03-05",
          }),
          entry({ id: "e2", plannedAmount: 100_000 }),
        ],
      },
      "2030-03-01",
    );
    expect(view.incomes).toHaveLength(1);
    expect(view.leftover).toBe(850_000);
    expect(view.available).toBe(950_000);
  });

  test("sin datos, el mes queda en cero", () => {
    expect(monthView(empty, "2030-03-01")).toEqual({
      month: "2030-03-01",
      incomes: [],
      entries: [],
      income: 0,
      expenses: 0,
      leftover: 0,
      available: 0,
    });
  });
});
