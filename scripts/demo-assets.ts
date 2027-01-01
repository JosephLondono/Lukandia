// Comprime el sistema de archivos de PGlite para la demo. Los servidores no
// comprimen ese tipo de archivo, y así pesa menos de la tercera parte.
import { mkdir } from "node:fs/promises";
import { gzipSync } from "bun";

const source = "node_modules/@electric-sql/pglite/dist/pglite.data";
await mkdir("public/demo", { recursive: true });
await Bun.write(
  "public/demo/pglite.data.gz",
  gzipSync(await Bun.file(source).bytes(), { level: 9 }),
);
