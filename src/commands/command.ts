import type { z } from "zod";
import type { Transaction } from "@/data/run-as-user";
import { Rejected } from "@/domain/rejected";

/** `null` si se guardó, o el mensaje para la persona si no. */
export type ActionResult = string | null;

/** Algo que se puede guardar. No sabe si corre en el servidor o en la demo. */
export type Command = {
  schema: z.ZodType;
  work: (tx: Transaction, input: never) => Promise<unknown>;
  /** La página desde la que se usa. */
  page: string;
  /** Reglas de la base que la persona puede corregir, con su mensaje. */
  rejections: Record<string, string>;
  /** A dónde ir al terminar, si la página actual deja de existir. */
  goTo?: string;
};

export function command<T>(
  schema: z.ZodType<T>,
  work: (tx: Transaction, input: T) => Promise<unknown>,
): Pick<Command, "schema" | "work"> {
  return { schema, work };
}

/** Agrega a cada comando lo que comparte su pantalla. */
export function forPage<Name extends string>(
  page: string,
  rejections: Record<string, string>,
  commands: Record<Name, Pick<Command, "schema" | "work" | "goTo">>,
): Record<Name, Command> {
  const entries = Object.entries(commands) as [Name, Command][];
  return Object.fromEntries(
    entries.map(([name, item]) => [name, { ...item, page, rejections }]),
  ) as Record<Name, Command>;
}

/**
 * Valida lo recibido y lo guarda. Los problemas que la persona puede entender
 * vuelven como mensaje; cualquier otro error sigue su camino.
 */
export async function execute(
  { schema, work, rejections }: Command,
  form: FormData,
  transaction: (
    work: (tx: Transaction) => Promise<unknown>,
  ) => Promise<unknown>,
): Promise<ActionResult> {
  const input = schema.safeParse(Object.fromEntries(form));
  if (!input.success) return input.error.issues[0].message;
  try {
    await transaction((tx) => work(tx, input.data as never));
    return null;
  } catch (error) {
    if (error instanceof Rejected) return error.message;
    const message = rejections[brokenRule(error)];
    if (message) return message;
    throw error;
  }
}

/** El nombre de la regla de la base que no se cumplió, o texto vacío. */
export function brokenRule(error: unknown): string {
  // `constraint_name` en la base del servidor y `constraint` en la demo.
  const cause = (error as { cause?: Record<string, string> } | null)?.cause;
  return cause?.constraint_name ?? cause?.constraint ?? "";
}
