// PostToolUse: formatea con Biome el archivo que Claude acaba de editar.
import { isAbsolute, relative, resolve } from "node:path";

const root = resolve(import.meta.dir, "../..");
const input = await Bun.stdin.json();
const file: string | undefined = input.tool_input?.file_path;

if (file) {
  const path = relative(root, resolve(root, file));
  const isInside = !path.startsWith("..") && !isAbsolute(path);

  if (isInside) {
    const result = Bun.spawnSync(
      [
        process.execPath,
        "run",
        "biome",
        "format",
        "--write",
        "--no-errors-on-unmatched",
        path,
      ],
      { cwd: root, stdout: "pipe", stderr: "pipe" },
    );
    if (result.exitCode !== 0) {
      console.error(`Biome no pudo formatear ${path}:\n${result.stderr}`);
      process.exit(2);
    }
  }
}
