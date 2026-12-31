import { expect, test } from "bun:test";
import { accumulatedLeftover, monthBalance } from "./balance";

const move = (
  month: string,
  planned: number,
  actual: number | null = null,
) => ({
  month,
  plannedAmount: planned,
  actualAmount: actual,
});

const incomes = [move("2030-01-01", 2_000), move("2030-02-01", 2_000)];
const entries = [
  move("2030-01-01", 400, 460),
  move("2030-01-01", 300),
  move("2030-02-01", 2_500),
];

test("usa lo real si ya se pagó y lo planeado si está pendiente", () => {
  expect(monthBalance("2030-01-01", incomes, entries)).toEqual({
    month: "2030-01-01",
    income: 2_000,
    expenses: 760,
    leftover: 1_240,
  });
});

test("el sobrante no pasa al mes siguiente; el acumulado va aparte", () => {
  const january = monthBalance("2030-01-01", incomes, entries);
  const february = monthBalance("2030-02-01", incomes, entries);
  expect(february.leftover).toBe(-500);
  expect(accumulatedLeftover([january, february])).toBe(740);
});
