import { expect, test } from "bun:test";
import { InvalidEnvError, parseEnv } from "./env-schema";

const valid = {
  DATABASE_URL: "postgresql://user:clave@127.0.0.1:5432/db",
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_ejemplo",
};

function problemsOf(source: Record<string, string | undefined>): string[] {
  try {
    parseEnv(source);
  } catch (error) {
    if (error instanceof InvalidEnvError) return error.problems;
    throw error;
  }
  return [];
}

test("acepta variables válidas", () => {
  expect(parseEnv({ ...valid, OTRA: "x" })).toEqual(valid);
});

test("nombra todas las que faltan, también las vacías", () => {
  expect(problemsOf({ SUPABASE_URL: "" })).toEqual([
    "DATABASE_URL: falta",
    "SUPABASE_URL: falta",
    "SUPABASE_PUBLISHABLE_KEY: falta",
  ]);
});

test("un valor mal escrito se nombra sin mostrarlo", () => {
  const problems = problemsOf({
    DATABASE_URL: "mysql://secreto-1",
    SUPABASE_URL: "secreto-2",
    SUPABASE_PUBLISHABLE_KEY: "sb_secret_secreto-3",
  });
  expect(problems).toHaveLength(3);
  expect(problems.join()).not.toContain("secreto-");
});
