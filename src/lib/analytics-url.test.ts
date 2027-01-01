import { expect, test } from "bun:test";
import { analyticsUrl } from "./analytics-url";

const site = "https://ejemplo.test";
const id = "3f2b8c1e-0a4d-4c7e-9b6f-1d2e3a4b5c6d";

test("quita los parámetros y el ancla", () => {
  expect(analyticsUrl(`${site}/plan?desde=2030-01#julio`)).toBe(`${site}/plan`);
  expect(analyticsUrl(`${site}/login?next=%2Fmetas%2F${id}`)).toBe(
    `${site}/login`,
  );
});

test("oculta el identificador de una meta", () => {
  expect(analyticsUrl(`${site}/metas/${id}`)).toBe(`${site}/metas/[id]`);
  expect(analyticsUrl(`${site}/demo/metas/${id}`)).toBe(
    `${site}/demo/metas/[id]`,
  );
});

test("deja igual una página normal", () => {
  expect(analyticsUrl(`${site}/demo`)).toBe(`${site}/demo`);
});
