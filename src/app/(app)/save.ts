import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import type { ActionResult } from "@/components/action-form";
import { endSession, getCurrentUser } from "@/data/auth";
import type { Transaction } from "@/data/run-as-user";
import { withUser } from "@/data/with-user";

/** Un problema que la persona puede entender. No se guarda nada. */
export class Rejected extends Error {}

/**
 * Crea la función que usan las acciones de una pantalla: valida lo recibido y
 * lo guarda con el usuario de la sesión. `rejections` traduce las reglas de la
 * base que la persona puede corregir.
 */
export function createSave(page: string, rejections: Record<string, string>) {
  const login = `/login?next=${page}`;

  return async function save<T>(
    schema: z.ZodType<T>,
    form: FormData,
    work: (tx: Transaction, input: T) => Promise<unknown>,
  ): Promise<ActionResult> {
    if (!(await getCurrentUser())) redirect(login);
    const input = schema.safeParse(Object.fromEntries(form));
    if (!input.success) return input.error.issues[0].message;
    try {
      await withUser((tx) => work(tx, input.data));
    } catch (error) {
      if (error instanceof Rejected) return error.message;
      const { constraint_name: rule = "", code } = causeOf(error);
      if (rejections[rule]) return rejections[rule];
      if (rule.endsWith("_user_id_users_id_fk")) {
        // La sesión sigue firmada, pero su usuario ya no existe.
        await endSession();
        redirect(login);
      }
      // Sin el error completo: trae los datos que se intentaron guardar.
      console.error("No se pudo guardar", { page, rule, code });
      return "No pudimos guardar. Inténtalo de nuevo.";
    }
    revalidatePath("/", "layout");
    return null;
  };
}

function causeOf(error: unknown): { constraint_name?: string; code?: string } {
  return (error as { cause?: object } | null)?.cause ?? {};
}
