import type postgres from "postgres";

const TIMEOUT_MS = 5_000;

type Services = {
  sql: postgres.Sql;
  supabaseUrl: string;
  supabaseKey: string;
};

/** Devuelve los problemas encontrados. Vacío si todo está bien. */
export async function checkConnections(services: Services): Promise<string[]> {
  const results = await Promise.all([
    checkDatabase(services.sql),
    checkAuth(services.supabaseUrl, services.supabaseKey),
  ]);
  return results.filter((problem) => problem !== null);
}

async function checkDatabase(sql: postgres.Sql): Promise<string | null> {
  try {
    const [role] = await withTimeout(
      sql<{ unsafe: boolean }[]>`
        select rolsuper or rolbypassrls as unsafe
        from pg_roles where rolname = current_user`,
    );
    return role?.unsafe === false
      ? null
      : "Base de datos: el usuario de DATABASE_URL puede saltarse la seguridad por usuario (RLS). Usa el rol app_server.";
  } catch (error) {
    // Nunca se incluye el error original: puede traer la dirección o el usuario.
    const code = (error as { code?: string } | null)?.code;
    return code === "28P01" || code === "28000"
      ? "Base de datos: usuario o contraseña incorrectos. Revisa DATABASE_URL."
      : "Base de datos: no responde. Enciéndela con `bun run db:start` y revisa DATABASE_URL.";
  }
}

async function checkAuth(url: string, key: string): Promise<string | null> {
  try {
    const response = await fetch(new URL("/auth/v1/health", url), {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok
      ? null
      : `Login: el servicio respondió con error ${response.status}. Revisa SUPABASE_URL y SUPABASE_PUBLISHABLE_KEY.`;
  } catch {
    return "Login: no responde. Enciéndelo con `bun run db:start` y revisa SUPABASE_URL.";
  }
}

async function withTimeout<T>(work: PromiseLike<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT_MS);
  });
  try {
    return await Promise.race([work, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
