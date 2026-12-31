import { expect, test } from "bun:test";
import { assertMoney, split, sum } from "./money";

test("reparte sin perder ni inventar dinero", () => {
  expect(split(500_000, 2)).toEqual([250_000, 250_000]);
  expect(split(100, 3)).toEqual([33, 33, 34]);
  expect(sum(split(1_000_001, 7))).toBe(1_000_001);
});

test("rechaza decimales, negativos y partes inválidas", () => {
  for (const amount of [0.5, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    expect(() => assertMoney(amount)).toThrow(RangeError);
  }
  expect(() => split(100, 0)).toThrow(RangeError);
});
