import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { connect } from "../../src/data/connect";
import type { Transaction } from "../../src/data/run-as-user";
import { entries } from "../../src/data/schema";
import { parseEnv } from "../../src/env-schema";

export const env = parseEnv(process.env);

/** Con el mismo rol que usa la app. */
export function connectApp() {
  const sql = connect(env.DATABASE_URL, 1);
  return { sql, db: drizzle(sql) };
}

/** Administrador de la base local, para preparar y limpiar las pruebas. */
export function connectAdmin() {
  const url = Object.assign(new URL(env.DATABASE_URL), {
    username: "supabase_admin",
    password: "postgres",
  });
  return postgres(url.href, { max: 1, connect_timeout: 5, onnotice: () => {} });
}

/** El código con el que la base rechazó la operación, o `null` si la aceptó. */
export async function rejection(work: Promise<unknown>) {
  try {
    await work;
    return null;
  } catch (error) {
    // Drizzle envuelve el error original en `cause`.
    const cause = ((error as Error).cause ?? error) as postgres.PostgresError;
    return cause.constraint_name ?? cause.code;
  }
}

/** Guarda tal cual un gasto fijo de un mes, para preparar las pruebas. */
export async function saveRecurringEntry(
  tx: Transaction,
  entry: typeof entries.$inferInsert & { recurringExpenseId: string },
) {
  await tx.insert(entries).values(entry);
}
