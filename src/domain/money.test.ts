import { expect, test } from "bun:test";
import {
  assertMoney,
  formatMoney,
  groupThousands,
  parseMoney,
  split,
  sum,
} from "./money";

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

test("muestra los montos en pesos", () => {
  expect(formatMoney(0)).toBe("$ 0");
  expect(formatMoney(950)).toBe("$ 950");
  expect(formatMoney(1_250_000)).toBe("$ 1.250.000");
  expect(formatMoney(-80_000)).toBe("-$ 80.000");
});

test("pone los puntos mientras se escribe", () => {
  expect(groupThousands("1250000")).toBe("1.250.000");
  expect(groupThousands("1.2500")).toBe("12.500");
  expect(groupThousands("$ 007a")).toBe("7");
  expect(groupThousands("")).toBe("");
});

test("lee montos escritos con o sin puntos, y rechaza lo dudoso", () => {
  expect(parseMoney(" 1.250.000 ")).toBe(1_250_000);
  expect(parseMoney("80000")).toBe(80_000);
  expect(parseMoney("0")).toBe(0);
  for (const text of ["", "-5", "1,5", "12.50", "1e6", "1000000000000"]) {
    expect(parseMoney(text)).toBeNull();
  }
});
