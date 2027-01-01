import { defineConfig } from "drizzle-kit";

// Drizzle solo genera el SQL. Lo aplica el CLI de Supabase, que lleva el historial.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/data/schema.ts",
  out: "./supabase/migrations",
  migrations: { prefix: "supabase" },
  schemaFilter: ["public", "app_private"],
});
