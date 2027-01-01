import { expect, test } from "bun:test";
import { rateOn, salaryForMonth, salaryPeriods, withRate } from "./salary";

const rates = [
  { monthlyAmount: 6_000, effectiveFrom: "2030-06-11" },
  { monthlyAmount: 3_000, effectiveFrom: "2030-01-01" },
];

test("un aumento a mitad de mes se paga por días", () => {
  // 10 días de 100 y 20 días de 200.
  expect(salaryForMonth(rates, "2030-06-01")).toBe(5_000);
});

test("un aumento no toca los meses anteriores", () => {
  expect(salaryForMonth(rates, "2030-05-01")).toBe(3_000);
  expect(salaryForMonth(rates, "2030-07-01")).toBe(6_000);
});

test("sin salario vigente es cero, y empezar a mitad de mes paga esos días", () => {
  expect(salaryForMonth([], "2030-01-01")).toBe(0);
  const started = [{ monthlyAmount: 3_000, effectiveFrom: "2030-03-16" }];
  expect(salaryForMonth(started, "2030-02-01")).toBe(0);
  expect(salaryForMonth(started, "2030-03-01")).toBe(1_500);
});

test("quedarse sin salario se registra como cero", () => {
  const ended = [...rates, { monthlyAmount: 0, effectiveFrom: "2030-08-01" }];
  expect(salaryForMonth(ended, "2030-08-01")).toBe(0);
});

test("admite varios cambios en un mes, y el día 31 cuenta desde el siguiente", () => {
  const changes = [
    { monthlyAmount: 3_000, effectiveFrom: "2030-01-01" },
    { monthlyAmount: 6_000, effectiveFrom: "2030-01-11" },
    { monthlyAmount: 9_000, effectiveFrom: "2030-01-21" },
  ];
  expect(salaryForMonth(changes, "2030-01-01")).toBe(6_000);
  const last = [
    changes[0],
    { monthlyAmount: 6_000, effectiveFrom: "2030-01-31" },
  ];
  expect(salaryForMonth(last, "2030-01-01")).toBe(3_000);
});

test("explica los días de cada salario en un mes con cambio", () => {
  const rates = [
    { monthlyAmount: 3_000_000, effectiveFrom: "2030-01-01" },
    { monthlyAmount: 3_300_000, effectiveFrom: "2030-03-16" },
  ];
  expect(salaryPeriods(rates, "2030-03-01")).toEqual([
    { days: 15, monthlyAmount: 3_000_000 },
    { days: 15, monthlyAmount: 3_300_000 },
  ]);
  expect(salaryPeriods(rates, "2030-04-01")).toEqual([
    { days: 30, monthlyAmount: 3_300_000 },
  ]);
  expect(salaryPeriods(rates, "2029-12-01")).toEqual([]);
});

test("encuentra el salario vigente y reemplaza el de la misma fecha", () => {
  const rates = [
    { monthlyAmount: 200, effectiveFrom: "2030-06-01" },
    { monthlyAmount: 100, effectiveFrom: "2030-01-01" },
  ];
  expect(rateOn(rates, "2029-12-31")).toBeNull();
  expect(rateOn(rates, "2030-05-31")?.monthlyAmount).toBe(100);
  expect(rateOn(rates, "2030-06-01")?.monthlyAmount).toBe(200);
  const added = { monthlyAmount: 300, effectiveFrom: "2030-06-01" };
  expect(withRate(rates, added)).toEqual([rates[1], added]);
});
