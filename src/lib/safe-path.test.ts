import { expect, test } from "bun:test";
import { safePath } from "./safe-path";

test("conserva las rutas de la app, con sus parámetros", () => {
  expect(safePath("/")).toBe("/");
  expect(safePath("/metas?mes=2030-01")).toBe("/metas?mes=2030-01");
});

test.each([
  "https://otro.example",
  "//otro.example",
  "/\\otro.example",
  "/.//otro.example",
  "/%2e//otro.example",
  "/\t/otro.example",
  "javascript:alert(1)",
  "metas",
  "",
])("rechaza %p", (value) => {
  expect(safePath(value)).toBe("/");
});

test("rechaza lo que no es texto", () => {
  expect(safePath(null)).toBe("/");
  expect(safePath(["/metas"])).toBe("/");
});
