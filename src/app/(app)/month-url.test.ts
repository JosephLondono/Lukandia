import { expect, test } from "bun:test";
import { monthFromUrl, monthHref } from "./month-url";

test("lee el mes de la dirección y descarta lo inválido", () => {
  expect(monthHref("2030-03-01")).toBe("/?mes=2030-03");
  expect(monthFromUrl("2030-03")).toBe("2030-03-01");
  for (const value of ["2030-13", "1999-01", "2030-3", "x", "", ["2030-03"]]) {
    expect(monthFromUrl(value)).toBeNull();
  }
  expect(monthFromUrl(undefined)).toBeNull();
});
