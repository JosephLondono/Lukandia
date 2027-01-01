import { describe, expect, test } from "bun:test";
import {
  changeInstallment,
  goalProgress,
  type Installment,
  payInstallment,
  planByAmount,
  planInstallments,
  postponeInstallment,
  rebalance,
  statusAfterPayment,
  undoInstallment,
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

test("planear por valor mensual deja el resto en el último abono", () => {
  expect(summary(planByAmount(2_000_000, "2030-01-01", 750_000))).toEqual([
    ["2030-01", 750_000],
    ["2030-02", 750_000],
    ["2030-03", 500_000],
  ]);
  expect(planByAmount(100, "2030-01-01", 500)).toHaveLength(1);
  expect(() => planByAmount(1_000_000, "2030-01-01", 1)).toThrow("diez años");
  expect(() => planByAmount(100, "2030-01-01", 0)).toThrow("mayor que cero");
  expect(() => planInstallments(100_000, "2030-01-01", 121)).toThrow("120");
});

test("un mes nuevo no cae en el pasado", () => {
  // Se paga o se mueve en junio un abono que venció en enero.
  const late = plan(250_000, 1);
  expect(
    summary(payInstallment(late, "1", 100_000, "new-month", "2030-07-01")),
  ).toEqual([
    ["2030-01", 100_000],
    ["2030-07", 150_000],
  ]);
  expect(summary(postponeInstallment(late, "1", "2030-07-01"))).toEqual([
    ["2030-07", 250_000],
  ]);
});

describe("deshacer un abono", () => {
  // Los abonos nuevos reciben id al guardarse.
  const saved = (items: Installment[]) =>
    items.map((item, i) => ({ ...item, id: item.id ?? `nuevo-${i}` }));

  test("quita el mes que se había creado por pagar menos", () => {
    const before = plan(500_000, 2);
    const paid = saved(payInstallment(before, "1", 100_000));
    expect(undoInstallment(paid, "1", 500_000)).toEqual(before);
  });

  test("devuelve lo descontado por pagar más", () => {
    const before = plan(1_000_000, 4);
    for (const amount of [300_000, 400_000, 500_000]) {
      const paid = payInstallment(before, "1", amount);
      const undone = undoInstallment(paid, "1", 1_000_000);
      expect(summary(undone)).toEqual(summary(before));
    }
  });
});

test("cambiar el total reparte la diferencia o la deja en un mes nuevo", () => {
  const paid = payInstallment(plan(750_000, 3), "1", 250_000);
  const amounts = (items: Installment[]) => summary(items).map(([, a]) => a);
  expect(amounts(rebalance(paid, 950_000, "spread"))).toEqual([
    250_000, 350_000, 350_000,
  ]);
  expect(amounts(rebalance(paid, 950_000, "new-month"))).toEqual([
    250_000, 250_000, 250_000, 200_000,
  ]);
  expect(amounts(rebalance(paid, 400_000, "spread"))).toEqual([
    250_000, 150_000,
  ]);
  expect(() => rebalance(paid, 200_000, "spread")).toThrow("más de lo que");
});

test("deudas y ahorros terminan al completarse; una compra espera", () => {
  const paid = payInstallment(plan(100, 1), "1", 100);
  expect(statusAfterPayment("debt", 100, paid)).toBe("done");
  expect(statusAfterPayment("saving", 100, paid)).toBe("done");
  expect(statusAfterPayment("purchase", 100, paid)).toBe("active");
  expect(statusAfterPayment("debt", 100, plan(100, 1))).toBe("active");
});

test("cambiar un abono pendiente conserva el total", () => {
  const changed = changeInstallment(plan(750_000, 3), "1", 100_000, "next");
  expect(summary(changed).map(([, amount]) => amount)).toEqual([
    100_000, 400_000, 250_000,
  ]);
  expect(goalProgress(750_000, changed)).toMatchObject({
    paid: 0,
    unplanned: 0,
  });
  const more = changeInstallment(plan(750_000, 3), "1", 600_000);
  expect(summary(more).map(([, amount]) => amount)).toEqual([600_000, 150_000]);
});
