import { expect, test } from "bun:test";
import { summarizeRecurring } from "./recurring-summary";

const expense = (
  name: string,
  groupName: string | null,
  amount: number,
  startsOn = "2030-01-01",
  endsOn: string | null = null,
) => ({
  id: name,
  name,
  groupName,
  startsOn,
  endsOn,
  amounts: [{ amount, effectiveFrom: startsOn }],
});

const all = [
  expense("Arriendo", null, 900),
  expense("Música", "Suscripciones", 17),
  expense("Internet", "Servicios", 80),
  expense("Energía", "Servicios", 110),
  expense("Curso", null, 50, "2030-06-01"),
  expense("Gimnasio", "Servicios", 75, "2030-01-01", "2030-02-01"),
];

test("el total de un grupo es la suma de sus gastos", () => {
  const { total, groups, upcoming, ended } = summarizeRecurring(
    all,
    "2030-03-01",
  );
  expect(groups.map((group) => [group.name, group.total])).toEqual([
    ["Servicios", 190],
    ["Suscripciones", 17],
    [null, 900],
  ]);
  expect(total).toBe(1_107);
  expect(upcoming.map((item) => item.name)).toEqual(["Curso"]);
  expect(ended.map((item) => item.name)).toEqual(["Gimnasio"]);
});

test("junta los grupos que solo cambian en mayúsculas", () => {
  const { groups } = summarizeRecurring(
    [
      expense("Frutas", "Mercado", 10),
      expense("Aseo", "mercado", 5),
      expense("Carne", "Mercado", 20),
    ],
    "2030-03-01",
  );
  expect(groups.map((group) => [group.name, group.total])).toEqual([
    ["Mercado", 35],
  ]);
});

test("un gasto cuenta hasta su último mes y deja de aparecer después", () => {
  const totalOf = (month: string) =>
    summarizeRecurring(all, month).groups.find((g) => g.name === "Servicios")
      ?.total;
  expect(totalOf("2030-02-01")).toBe(265);
  expect(totalOf("2030-03-01")).toBe(190);
});
