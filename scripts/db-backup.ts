// Guarda una copia de producción en private/copias. Con --local, copia la base
// local, para probar. Necesita `supabase login` y `supabase link`.
import { mkdir } from "node:fs/promises";
import { $ } from "bun";
import { formatCopies, parseCopies, summarize } from "./backup-file";

const isLocal = process.argv.includes("--local");
const target = isLocal ? [] : ["--remote"];
const schemas = "public,app_private,auth";

// A la memoria y no a un archivo: el volcado completo trae sesiones y tokens.
const dump =
  await $`supabase db dump ${target} --data-only --use-copy --schema ${schemas}`
    .nothrow()
    .quiet();
if (dump.exitCode !== 0) {
  console.error(dump.stderr.toString().trim());
  console.error("✗ No se pudo hacer la copia");
  process.exit(1);
}

const copies = parseCopies(dump.stdout.toString());
const folder = "private/copias";
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const path = `${folder}/${isLocal ? "local" : "lukandia"}-${stamp}.sql`;
await mkdir(folder, { recursive: true });
await Bun.write(path, formatCopies(copies));

for (const copy of copies) console.log(`  ${copy.table}: ${summarize(copy)}`);
console.log(`✓ Copia guardada en ${path}`);
console.log("  Tiene tus datos reales: guárdala también fuera de este PC.");
