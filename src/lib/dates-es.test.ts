import { expect, test } from "bun:test";
import {
  formatDate,
  formatMonth,
  formatMonthAbbr,
  formatShortDate,
  today,
} from "./dates-es";

test("hoy es la fecha de Colombia, no la del servidor", () => {
  expect(today(new Date("2030-02-01T04:59:00Z"))).toBe("2030-01-31");
  expect(today(new Date("2030-02-01T05:00:00Z"))).toBe("2030-02-01");
});

test("escribe fechas y meses en español", () => {
  expect(formatMonth("2030-03-01")).toBe("marzo de 2030");
  expect(formatMonthAbbr("2030-03-01")).toBe("mar 2030");
  expect(formatDate("2030-12-06")).toBe("6 de diciembre de 2030");
  expect(formatShortDate("2030-12-06")).toBe("6 de diciembre");
});
