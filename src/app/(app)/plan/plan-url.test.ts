import { expect, test } from "bun:test";
import { planFromUrl, planHref } from "./plan-url";

test("lee el rango de la dirección, o seis meses desde el actual", () => {
  const now = "2030-03-01";
  expect(planHref(now, 12)).toBe("/plan?desde=2030-03&meses=12");
  expect(planFromUrl({ desde: "2031-01", meses: "12" }, now)).toEqual({
    from: "2031-01-01",
    span: 12,
  });
  for (const params of [{}, { desde: "x", meses: "500" }, { meses: ["12"] }]) {
    expect(planFromUrl(params, now)).toEqual({ from: now, span: 6 });
  }
});
