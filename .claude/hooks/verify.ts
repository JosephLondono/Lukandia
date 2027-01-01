// Stop: si hay cambios de código, corre tipos y tests antes de terminar el turno.
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
const input = await Bun.stdin.json();

// Ya se devolvió el error una vez: no insistir, para no entrar en un ciclo.
if (input.stop_hook_active) process.exit(0);

const status = Bun.spawnSync(
  ["git", "status", "--porcelain", "--untracked-files=all"],
  { cwd: root },
).stdout.toString();
if (!/\.(ts|tsx|json)"?$/m.test(status)) process.exit(0);

async function run(...args: string[]) {
  const child = Bun.spawn([process.execPath, ...args], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });
  const [out, err, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);
  return code === 0 ? "" : `bun ${args.join(" ")} falló:\n${out}${err}`;
}

const checks = [run("run", "typecheck")];
// `bun test` falla cuando no existe ningún test.
const tests = new Bun.Glob("src/**/*.test.{ts,tsx}").scanSync({ cwd: root });
if (!tests.next().done) checks.push(run("run", "test"));

const failures = (await Promise.all(checks)).filter(Boolean);
if (failures.length > 0) {
  console.error(failures.join("\n\n").slice(-8000));
  process.exit(2);
}
