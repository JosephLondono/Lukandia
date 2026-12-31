import { expect, test } from "bun:test";
import { addMonths, monthOf } from "./dates";

test("suma meses cruzando de año", () => {
  expect(addMonths("2030-11-01", 1)).toBe("2030-12-01");
  expect(addMonths("2030-12-01", 1)).toBe("2031-01-01");
  expect(addMonths("2030-01-01", -1)).toBe("2029-12-01");
});

test("rechaza fechas que no existen", () => {
  expect(monthOf("2028-02-29")).toBe("2028-02-01");
  for (const date of ["2030-02-29", "2030-13-01", "2030-04-31", "hoy"]) {
    expect(() => monthOf(date)).toThrow(RangeError);
  }
});
