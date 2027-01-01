import { expect, test } from "bun:test";
import { z } from "zod";
import { Rejected } from "@/domain/rejected";
import { commands } from ".";
import { command, execute, forPage } from "./command";
import { name } from "./inputs";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
};
const failing = (error: unknown) =>
  forPage(
    "/",
    { una_regla: "Eso no se puede." },
    {
      save: command(z.object({ name }), async () => {
        throw error;
      }),
    },
  ).save;
// Ninguna de estas pruebas llega a usar la base.
const transaction = (work: (tx: never) => Promise<unknown>) =>
  work(undefined as never);

test("ningún comando acepta un formulario vacío", async () => {
  for (const item of Object.values(commands)) {
    let isCalled = false;
    const problem = await execute(item, form({}), async () => {
      isCalled = true;
    });
    expect(problem).toBeString();
    expect(isCalled).toBe(false);
  }
});

test("explica lo que la persona puede corregir, y no oculta lo demás", async () => {
  const run = (error: unknown) =>
    execute(failing(error), form({ name: "x" }), transaction);
  expect(await run(new Rejected("Ya estaba pagado."))).toBe(
    "Ya estaba pagado.",
  );
  // La base del servidor y la de la demo nombran distinto la regla.
  for (const key of ["constraint_name", "constraint"]) {
    const error = new Error("falla", { cause: { [key]: "una_regla" } });
    expect(await run(error)).toBe("Eso no se puede.");
  }
  await expect(run(new Error("sin conexión"))).rejects.toThrow("sin conexión");
});
