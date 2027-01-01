import "server-only";
import { getEnv } from "@/env";
import { InvalidEnvError } from "@/env-schema";
import { checkConnections } from "./check-connections";
import { getSql } from "./db";

export async function findConnectionProblems(): Promise<string[]> {
  const env = getEnv();
  return checkConnections({
    sql: getSql(),
    supabaseUrl: env.SUPABASE_URL,
    supabaseKey: env.SUPABASE_PUBLISHABLE_KEY,
  });
}

/**
 * En desarrollo, cualquier problema detiene la app. En producción solo la
 * detienen las variables inválidas: si la base falla un momento, sigue viva
 * para recuperarse sola.
 */
export async function verifyStartup(): Promise<void> {
  try {
    const problems = await findConnectionProblems();
    if (problems.length === 0) {
      console.log("✓ Base de datos y login conectados");
      return;
    }
    report("La app no pudo conectarse", problems);
    if (process.env.NODE_ENV !== "production") await stop();
  } catch (error) {
    if (!(error instanceof InvalidEnvError)) throw error;
    report("Faltan variables o están mal escritas", [
      ...error.problems,
      "Corrígelas en .env.local. En .env.example está la lista completa.",
    ]);
    await stop();
  }
}

async function stop(): Promise<never> {
  // Una pausa para cerrar conexiones: en Windows, salir de golpe con alguna a
  // medias agrega un error de Node que tapa el mensaje.
  await new Promise((resolve) => setTimeout(resolve, 200));
  process.exit(1);
}

function report(title: string, problems: string[]): void {
  console.error(
    `\n✗ ${title}:\n${problems.map((p) => `  - ${p}`).join("\n")}\n`,
  );
}
