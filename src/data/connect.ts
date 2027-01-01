import postgres from "postgres";

export function connect(url: string, max: number): postgres.Sql {
  return postgres(url, {
    max,
    connect_timeout: 5,
    idle_timeout: 20,
    // El pooler de Supabase en producción no admite consultas preparadas.
    prepare: false,
    // Fuera de este equipo, la conexión siempre va cifrada.
    ssl: isLocal(url) ? false : "require",
    // Evita recordar los números internos de los tipos: cambian al recrear la
    // base, y con la app encendida leería mal los estados, sin dar error.
    fetch_types: false,
  });
}

function isLocal(url: string): boolean {
  return ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
}
