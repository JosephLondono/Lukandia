import { expect, test } from "bun:test";
import { groupKey, resolveGroup, uniqueGroups } from "./groups";

test("mayúsculas, tildes y espacios no hacen otro grupo", () => {
  for (const name of ["mercado", "MERCADO", "  Mercado "]) {
    expect(groupKey(name)).toBe("mercado");
  }
  expect(groupKey("Música  y cine")).toBe(groupKey("musica y Cine"));
  // La ñ es otra letra, no una n con tilde.
  expect(groupKey("Año")).not.toBe(groupKey("Ano"));
});

test("queda la forma más usada, en orden alfabético", () => {
  expect(
    uniqueGroups(["mercado", "Servicios", "Mercado", "Mercado", "Ahorro"]),
  ).toEqual(["Ahorro", "Mercado", "Servicios"]);
});

test("usa el grupo que ya existe, o crea uno nuevo", () => {
  expect(resolveGroup(" mercado", ["Mercado"])).toBe("Mercado");
  expect(resolveGroup("  Casa   nueva ", ["Mercado"])).toBe("Casa nueva");
});
