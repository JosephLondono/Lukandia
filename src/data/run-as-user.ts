import { sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export type Transaction = Parameters<
  Parameters<PostgresJsDatabase["transaction"]>[0]
>[0];

/**
 * Ejecuta las consultas como ese usuario, para que RLS se aplique. El rol y el
 * usuario duran solo esta transacción: no pasan a la siguiente petición.
 */
export function runAsUser<T>(
  db: PostgresJsDatabase,
  userId: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  const claims = JSON.stringify({ sub: userId, role: "authenticated" });
  return db.transaction(async (tx) => {
    await tx.execute(
      sql`select set_config('request.jwt.claims', ${claims}, true),
                 set_config('role', 'authenticated', true)`,
    );
    return work(tx);
  });
}
