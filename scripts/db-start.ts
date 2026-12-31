// Enciende la máquina de Podman, si está apagada, y luego Supabase local.
import { $ } from "bun";

const state = await $`podman machine inspect --format {{.State}}`
  .nothrow()
  .quiet();
if (state.exitCode !== 0) {
  console.error(
    "Podman no está listo. Instálalo y ejecuta `podman machine init`.",
  );
  process.exit(1);
}
if (state.stdout.toString().trim() !== "running") {
  await $`podman machine start`;
}
const { exitCode } = await $`supabase start`.nothrow();
process.exit(exitCode);
