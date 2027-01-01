// Autoriza un correo para entrar con Google. Solo en la base local.
import { z } from "zod";
import { allowEmail, connectLocalAdmin } from "./local-admin";

const email = z.email().safeParse(process.argv[2]?.trim().toLowerCase());
if (!email.success) {
  console.error("Uso: bun run db:allow correo@ejemplo.com");
  process.exit(1);
}

const sql = connectLocalAdmin();
try {
  await allowEmail(sql, email.data);
  console.log(`✓ ${email.data} ya puede entrar con Google`);
} catch {
  console.error(
    "No se pudo guardar. Enciende la base con `bun run db:start` y aplica las migraciones con `bun run db:migrate`.",
  );
  process.exitCode = 1;
} finally {
  await sql.end();
}
