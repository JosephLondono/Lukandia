import "server-only";
import { type Env, parseEnv } from "./env-schema";

let env: Env | undefined;

/** Único lugar que lee las variables. Se valida al primer uso, no al compilar. */
export function getEnv(): Env {
  env ??= parseEnv(process.env);
  return env;
}
