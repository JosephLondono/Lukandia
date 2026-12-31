// Tras el build: comprueba que nada de lo que recibe el navegador contenga una
// variable de entorno ni su valor.
import { envNames } from "../src/env-schema";

const secrets = envNames.flatMap((name) => [name, process.env[name] || name]);
const publicFiles = [
  ".next/static/**/*",
  ".next/server/app/**/*.html",
  ".next/server/app/**/*.rsc",
  ".next/server/app/**/*.body",
].flatMap((pattern) => [...new Bun.Glob(pattern).scanSync({ dot: true })]);
const problems: string[] = [];

for (const path of publicFiles) {
  const text = await Bun.file(path).text();
  if (secrets.some((secret) => text.includes(secret))) {
    problems.push(`${path} contiene una variable de entorno`);
  }
}
for await (const path of new Bun.Glob("src/**/*.{ts,tsx}").scan()) {
  if ((await Bun.file(path).text()).includes("NEXT_PUBLIC_")) {
    problems.push(`${path} usa NEXT_PUBLIC_`);
  }
}
if (publicFiles.length === 0)
  problems.push("No hay archivos que revisar: ¿falló el build?");

if (problems.length > 0) {
  console.error(`✗ Variables expuestas:\n${problems.join("\n")}`);
  process.exit(1);
}
console.log(
  `✓ Ninguna variable llega al navegador (${publicFiles.length} archivos)`,
);
