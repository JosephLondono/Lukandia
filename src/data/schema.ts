import { sql } from "drizzle-orm";
import { pgPolicy, pgRole, pgSchema, text } from "drizzle-orm/pg-core";

// Las tablas de docs/mer.drawio se definen aquí en la spec 3.

/** Datos internos: la app no tiene permiso para leer este esquema. */
export const appPrivate = pgSchema("app_private");

const supabaseAuthAdmin = pgRole("supabase_auth_admin").existing();

/** Correos que pueden registrarse. Se agregan con `bun run db:allow`. */
export const allowedEmails = appPrivate
  .table("allowed_emails", { email: text().primaryKey() }, () => [
    pgPolicy("El servicio de login puede consultar la lista", {
      for: "select",
      to: supabaseAuthAdmin,
      using: sql`true`,
    }),
  ])
  .enableRLS();
