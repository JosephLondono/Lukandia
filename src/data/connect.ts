import postgres from "postgres";

export function connect(url: string, max: number): postgres.Sql {
  return postgres(url, {
    max,
    connect_timeout: 5,
    idle_timeout: 20,
    // El pooler de Supabase en producción no admite consultas preparadas.
    prepare: false,
    // Evita recordar los números internos de los tipos: cambian al recrear la
    // base, y con la app encendida leería mal los estados, sin dar error.
    fetch_types: false,
  });
}
