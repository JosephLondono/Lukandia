import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import { runAsUser, type Transaction } from "@/data/run-as-user";
import { SUPABASE, USER } from "./setup";

export type DemoTransaction = <T>(
  work: (tx: Transaction) => Promise<T>,
) => Promise<T>;

/** Un PostgreSQL dentro del navegador, con nuestras tablas y reglas. */
export async function createDemo(
  migrations: readonly string[],
  data: string,
): Promise<DemoTransaction> {
  // Pesa varios MB: se descarga solo al abrir la demo.
  const [{ PGlite }, { drizzle }, fsBundle] = await Promise.all([
    import("@electric-sql/pglite"),
    import("drizzle-orm/pglite"),
    downloadFiles(),
  ]);
  const client = await PGlite.create({ fsBundle });
  for (const sql of [SUPABASE, ...migrations, data]) await client.exec(sql);
  // Es otro controlador para la misma base: las consultas son idénticas.
  const db = drizzle({ client }) as unknown as PostgresJsDatabase;
  return (work) => runAsUser(db, USER, work);
}

/** Los archivos de PostgreSQL, que scripts/demo-assets.ts deja comprimidos. */
async function downloadFiles(): Promise<Blob> {
  const response = await fetch("/demo/pglite.data.gz");
  if (!response.ok || !response.body) throw new Error("Falta pglite.data.gz");
  const files = response.body.pipeThrough(new DecompressionStream("gzip"));
  return new Response(files).blob();
}
