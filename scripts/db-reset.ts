// Recrea la base local con los datos inventados de supabase/seed.sql. Borra
// todo, salvo la lista de correos autorizados.
import { $ } from "bun";
import { allowEmail, connectLocalAdmin } from "./local-admin";

const emails = await readAllowed();
const { exitCode } = await $`supabase db reset`.nothrow();
// También si falló a medias: la lista ya se borró y no se puede recuperar.
await restoreAllowed();
console.log("Los usuarios se borraron: vuelve a entrar en la app.");
process.exit(exitCode);

async function restoreAllowed(): Promise<void> {
  if (emails.length === 0) return;
  const sql = connectLocalAdmin();
  try {
    for (const email of emails) await allowEmail(sql, email);
    console.log("✓ Correos autorizados conservados");
  } catch {
    console.error(
      `No se pudo conservar la lista. Autoriza de nuevo con \`bun run db:allow\`: ${emails.join(", ")}`,
    );
  } finally {
    await sql.end();
  }
}

async function readAllowed(): Promise<string[]> {
  const sql = connectLocalAdmin();
  try {
    const rows = await sql<{ email: string }[]>`
      select email from app_private.allowed_emails`;
    return rows.map((row) => row.email);
  } catch {
    // La base está vacía o a medias: no hay nada que conservar.
    return [];
  } finally {
    await sql.end();
  }
}
