import { describe, expect, test } from "bun:test";
import {
  goalProgress,
  type Installment,
  payInstallment,
  planInstallments,
  postponeInstallment,
} from "./goals";

const plan = (total: number, months: number): Installment[] =>
  planInstallments(total, "2030-01-01", months).map((item, i) => ({
    ...item,
    id: `${i + 1}`,
  }));

const summary = (items: Installment[]) =>
  items.map((i) => [i.month.slice(0, 7), i.actualAmount ?? i.plannedAmount]);

test("un celular de 2M en dos meses", () => {
  expect(summary(plan(2_000_000, 2))).toEqual([
    ["2030-01", 1_000_000],
    ["2030-02", 1_000_000],
  ]);
});

describe("pagar 100k de un abono de 250k", () => {
  test("por defecto crea un mes nuevo con lo que faltó", () => {
    const result = payInstallment(plan(500_000, 2), "1", 100_000);
    expect(summary(result)).toEqual([
      ["2030-01", 100_000],
      ["2030-02", 250_000],
      ["2030-03", 150_000],
    ]);
    expect(goalProgress(500_000, result)).toEqual({
      paid: 100_000,
      pending: 400_000,
      remaining: 400_000,
      unplanned: 0,
    });
  });

  test("puede sumarse al siguiente", () => {
    const result = payInstallment(plan(750_000, 3), "1", 100_000, "next");
    expect(summary(result).map(([, amount]) => amount)).toEqual([
      100_000, 400_000, 250_000,
    ]);
  });

  test("puede repartirse entre los pendientes", () => {
    const result = payInstallment(plan(750_000, 3), "1", 100_000, "spread");
    expect(summary(result).map(([, amount]) => amount)).toEqual([
      100_000, 325_000, 325_000,
    ]);
  });

  test("si era el último, siempre crea un mes nuevo", () => {
    for (const strategy of ["next", "spread"] as const) {
      const result = payInstallment(plan(250_000, 1), "1", 100_000, strategy);
      expect(summary(result)).toEqual([
        ["2030-01", 100_000],
        ["2030-02", 150_000],
      ]);
    }
  });
});

test("pagar de más descuenta desde el último abono", () => {
  const result = payInstallment(plan(750_000, 3), "1", 550_000);
  expect(summary(result)).toEqual([
    ["2030-01", 550_000],
    ["2030-02", 200_000],
  ]);
  expect(goalProgress(750_000, result).unplanned).toBe(0);
});

test("no deja pagar más que la meta, pagar dos veces ni pagar cero", () => {
  const installments = plan(500_000, 2);
  expect(() => payInstallment(installments, "1", 500_001)).toThrow(RangeError);
  expect(() => payInstallment(installments, "1", 0)).toThrow(RangeError);
  const paid = payInstallment(installments, "1", 250_000);
  expect(() => payInstallment(paid, "1", 250_000)).toThrow("ya está pagado");
});

test("aplazar mueve el abono al final sin cambiar el total", () => {
  const result = postponeInstallment(plan(500_000, 2), "1");
  expect(summary(result)).toEqual([
    ["2030-02", 250_000],
    ["2030-03", 250_000],
  ]);
});

test("cambiar el total de la meta muestra cuánto falta o sobra por planear", () => {
  const installments = plan(500_000, 2);
  expect(goalProgress(600_000, installments).unplanned).toBe(100_000);
  expect(goalProgress(400_000, installments).unplanned).toBe(-100_000);
});

test("no modifica la lista original", () => {
  const installments = plan(500_000, 2);
  const before = structuredClone(installments);
  payInstallment(installments, "1", 100_000, "next");
  expect(installments).toEqual(before);
});
