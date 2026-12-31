import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: "debe ser una dirección postgresql://",
  }),
  SUPABASE_URL: z.url({
    protocol: /^https?$/,
    error: "debe ser una dirección http:// o https://",
  }),
  SUPABASE_PUBLISHABLE_KEY: z
    .string({ error: "debe ser la clave publicable (sb_publishable_...)" })
    .startsWith("sb_publishable_", {
      error: "debe ser la clave publicable (sb_publishable_...)",
    }),
});

export type Env = z.infer<typeof schema>;
export const envNames = Object.keys(schema.shape) as (keyof Env)[];

/** Los mensajes nombran cada variable, pero nunca muestran su valor. */
export class InvalidEnvError extends Error {
  constructor(readonly problems: string[]) {
    super(`Variables de entorno inválidas:\n${problems.join("\n")}`);
    this.name = "InvalidEnvError";
  }
}

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = schema.safeParse(source);
  if (result.success) return result.data;
  throw new InvalidEnvError(
    result.error.issues.map((issue) => {
      const name = String(issue.path[0]);
      return source[name] ? `${name}: ${issue.message}` : `${name}: falta`;
    }),
  );
}
