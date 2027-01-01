import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import type postgres from "postgres";
import { getEnv } from "@/env";
import { connect } from "./connect";

// En desarrollo, Next.js recarga los módulos: se reutiliza la misma conexión.
const shared = globalThis as typeof globalThis & { lukandiaSql?: postgres.Sql };

export function getSql(): postgres.Sql {
  shared.lukandiaSql ??= connect(getEnv().DATABASE_URL, 5);
  return shared.lukandiaSql;
}

export function getDb() {
  return drizzle(getSql());
}
