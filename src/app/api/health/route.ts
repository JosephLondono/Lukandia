import { connection } from "next/server";
import { findConnectionProblems } from "@/data/startup";

const CACHE_MS = 10_000;
let last: { at: number; result: Promise<boolean> } | undefined;

/** Público: solo dice si está bien o mal. Los detalles van al registro. */
export async function GET() {
  await connection();
  // Se reutiliza unos segundos para que nadie sature la base con peticiones.
  if (!last || Date.now() - last.at > CACHE_MS) {
    last = { at: Date.now(), result: isHealthy() };
  }
  const ok = await last.result;
  return Response.json(
    { ok },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}

async function isHealthy(): Promise<boolean> {
  try {
    const problems = await findConnectionProblems();
    for (const problem of problems) console.error(problem);
    return problems.length === 0;
  } catch {
    console.error("La comprobación de salud falló");
    return false;
  }
}
