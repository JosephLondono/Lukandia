import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { getEnv } from "@/env";

// En desarrollo, Next.js recarga los módulos: se reutiliza la misma conexión.
const shared = globalThis as typeof globalThis & { lukandiaSql?: postgres.Sql };

export function getSql(): postgres.Sql {
  shared.lukandiaSql ??= postgres(getEnv().DATABASE_URL, {
    max: 5,
    connect_timeout: 5,
    idle_timeout: 20,
    // El pooler de Supabase en producción no admite consultas preparadas.
    prepare: false,
  });
  return shared.lukandiaSql;
}

export function getDb() {
  return drizzle(getSql());
}
