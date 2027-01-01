// Carga una copia en la base LOCAL y comprueba que esté completa. Borra lo que
// haya en la base local; para volver a los datos inventados: `bun run db:reset`.
import { $ } from "bun";
import {
  formatCopies,
  keepColumns,
  parseCopies,
  summarize,
} from "./backup-file";
import { connectLocalAdmin } from "./local-admin";

const CONTAINER = "supabase_db_lukandia";

const file = Bun.file(process.argv[2] ?? "");
if (!process.argv[2] || !(await file.exists())) {
  console.error("Uso: bun run db:restore private/copias/<archivo>.sql");
  process.exit(1);
}
const saved = parseCopies(await file.text());

const reset = await $`supabase db reset --no-seed`.nothrow().quiet();
if (reset.exitCode !== 0) {
  console.error(reset.stderr.toString().trim());
  process.exit(1);
}

const sql = connectLocalAdmin();
const columns = await sql<{ table: string; names: string[] }[]>`
  select table_schema || '.' || table_name as table,
         array_agg(column_name::text) as names
  from information_schema.columns
  where is_generated = 'NEVER'
  group by 1`;
await sql`alter role app_server with password 'app_server_local'`;
await sql.end();

const known = new Map(columns.map((row) => [row.table, new Set(row.names)]));
const copies = saved.map((copy) =>
  keepColumns(copy, known.get(copy.table) ?? new Set()),
);
const script = new Response(formatCopies(copies));
const psql = ["psql", "-U", "postgres", "-q1", "-v", "ON_ERROR_STOP=1"];
const load = await $`podman exec -i ${CONTAINER} ${psql} < ${script}`
  .nothrow()
  .quiet();
if (load.exitCode !== 0) {
  // Sin el detalle de la fila: puede traer datos reales.
  const [reason] = load.stderr.toString().split("\n");
  console.error(`✗ La copia no se pudo restaurar: ${reason}`);
  process.exit(1);
}

const dump =
  await $`supabase db dump --data-only --use-copy --schema public,app_private,auth`.quiet();
const restored = parseCopies(dump.stdout.toString());
let isEqual = true;
saved.forEach((copy, i) => {
  const [before, after] = [summarize(copy), summarize(restored[i])];
  if (before !== after) isEqual = false;
  console.log(`  ${before === after ? "✓" : "✗"} ${copy.table}: ${after}`);
});
if (!isEqual) {
  console.error("✗ La base restaurada no tiene lo mismo que la copia");
  process.exit(1);
}
console.log("✓ Restaurada: mismos registros y totales");
console.log("  Al terminar de revisar, bórrala con `bun run db:reset`.");
