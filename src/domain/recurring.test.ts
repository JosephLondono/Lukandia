import { expect, test } from "bun:test";
import { recurringAmountForMonth, repricePending } from "./recurring";

const expense = {
  startsOn: "2030-01-15",
  endsOn: "2030-04-10",
  amounts: [
    { amount: 2_100, effectiveFrom: "2030-03-01" },
    { amount: 2_000, effectiveFrom: "2030-01-15" },
  ],
};

test("cada mes usa el valor vigente", () => {
  expect(recurringAmountForMonth(expense, "2030-02-01")).toBe(2_000);
  expect(recurringAmountForMonth(expense, "2030-03-01")).toBe(2_100);
});

test("no aplica antes de empezar ni después de terminar", () => {
  expect(recurringAmountForMonth(expense, "2029-12-01")).toBeNull();
  expect(recurringAmountForMonth(expense, "2030-01-01")).toBe(2_000);
  expect(recurringAmountForMonth(expense, "2030-04-01")).toBe(2_100);
  expect(recurringAmountForMonth(expense, "2030-05-01")).toBeNull();
});

test("subir el precio no toca lo ya pagado", () => {
  const paid = {
    month: "2030-03-01",
    plannedAmount: 2_000,
    actualAmount: 2_000,
  };
  const pending = {
    month: "2030-04-01",
    plannedAmount: 2_000,
    actualAmount: null,
  };
  expect(repricePending([paid, pending], expense)).toEqual([
    paid,
    { ...pending, plannedAmount: 2_100 },
  ]);
});
