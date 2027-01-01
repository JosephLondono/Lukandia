import { expect, test } from "bun:test";
import { countMonths, semesterOf } from "@/domain/dates";
import { moveEnd, planFromUrl, planHref, shiftRange } from "./plan-url";

const NOW = "2030-03-01";
const range = (from: string, to: string) => ({
  from: `${from}-01`,
  to: `${to}-01`,
});

test("lee el rango de la dirección, o seis meses desde el actual", () => {
  expect(planHref(range("2030-03", "2030-07"))).toBe(
    "/plan?desde=2030-03&hasta=2030-07",
  );
  expect(planFromUrl({ desde: "2031-01", hasta: "2031-03" }, NOW)).toEqual(
    range("2031-01", "2031-03"),
  );
  for (const params of [
    {},
    { desde: "2031-01" },
    { desde: "x", hasta: "2031-01" },
    { desde: "2031-05", hasta: "2031-01" },
  ]) {
    expect(planFromUrl(params, NOW)).toEqual(range("2030-03", "2030-08"));
  }
  expect(planFromUrl({ desde: "2030-01", hasta: "2090-01" }, NOW)).toEqual(
    range("2030-01", "2031-12"),
  );
});

test("los semestres van de enero a junio y de julio a diciembre", () => {
  expect(semesterOf("2030-06-01")).toEqual(range("2030-01", "2030-06"));
  expect(semesterOf("2030-07-01")).toEqual(range("2030-07", "2030-12"));
  const first = semesterOf("2030-01-01");
  expect(shiftRange(first, 1)).toEqual(semesterOf("2030-12-01"));
  expect(shiftRange(first, -1)).toEqual(range("2029-07", "2029-12"));
});

test("mover un extremo nunca deja el rango al revés ni muy largo", () => {
  const start = range("2030-03", "2030-07");
  expect(countMonths(start)).toBe(5);
  expect(moveEnd(start, "from", "2030-05-01")).toEqual(
    range("2030-05", "2030-07"),
  );
  expect(moveEnd(start, "from", "2030-09-01")).toEqual(
    range("2030-09", "2030-09"),
  );
  expect(moveEnd(start, "to", "2030-01-01")).toEqual(
    range("2030-01", "2030-01"),
  );
  expect(moveEnd(start, "to", "2035-01-01")).toEqual(
    range("2033-02", "2035-01"),
  );
  expect(moveEnd(start, "from", "2020-01-01")).toEqual(
    range("2020-01", "2021-12"),
  );
});
