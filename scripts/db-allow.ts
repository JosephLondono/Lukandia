// Autoriza un correo para entrar con Google. Solo en la base local.
import postgres from "postgres";
import { z } from "zod";

const email = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
if (!email.success) {
  console.error("Uso: bun run db:allow correo@ejemplo.com");
  process.exit(1);
}

const sql = postgres(
  "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  {
    max: 1,
    connect_timeout: 5,
  },
);
try {
  await sql`
    insert into app_private.allowed_emails (email) values (${email.data})
    on conflict do nothing`;
  console.log(`✓ ${email.data} ya puede entrar con Google`);
} catch {
  console.error(
    "No se pudo guardar. Enciende la base con `bun run db:start` y aplica las migraciones con `bun run db:migrate`.",
  );
  process.exitCode = 1;
} finally {
  await sql.end();
}
