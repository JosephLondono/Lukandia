import postgres from "postgres";

/** Administrador de la base local. Nunca apunta a producción. */
export function connectLocalAdmin(): postgres.Sql {
  return postgres("postgresql://postgres:postgres@127.0.0.1:54322/postgres", {
    max: 1,
    connect_timeout: 5,
  });
}

export async function allowEmail(sql: postgres.Sql, email: string) {
  await sql`
    insert into app_private.allowed_emails (email) values (${email})
    on conflict do nothing`;
}
