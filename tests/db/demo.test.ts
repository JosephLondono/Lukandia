import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { SUPABASE, USER } from "../../src/app/demo/setup";
import { commands } from "../../src/commands";
import { execute } from "../../src/commands/command";
import { loadMonthPage } from "../../src/data/pages";
import { runAsUser, type Transaction } from "../../src/data/run-as-user";
import { monthOf } from "../../src/domain/dates";
import { today } from "../../src/lib/dates-es";

const read = (path: string) => readFileSync(`supabase/${path}`, "utf8");

test("la demo arranca con las mismas migraciones y se puede usar", async () => {
  const client = await PGlite.create();
  const migrations = readdirSync("supabase/migrations")
    .filter((file) => file.endsWith(".sql"))
    .sort();
  await client.exec(SUPABASE);
  for (const file of migrations) await client.exec(read(`migrations/${file}`));
  await client.exec(read("demo-data.sql"));

  const db = drizzle({ client }) as unknown as PostgresJsDatabase;
  const run = <T>(work: (tx: Transaction) => Promise<T>) =>
    runAsUser(db, USER, work);
  const now = today();
  const month = monthOf(now);
  const load = () => run((tx) => loadMonthPage(tx, month, now));

  const { view } = (await load()).overview;
  expect(view.leftover).toBe(1_383_000);

  const fields = new FormData();
  fields.set("month", month);
  fields.set("name", "Cine");
  fields.set("amount", "40.000");
  fields.set("on", now);
  expect(await execute(commands.addExpense, fields, run)).toBeNull();
  expect((await load()).overview.view.leftover).toBe(1_343_000);
}, 20_000);
