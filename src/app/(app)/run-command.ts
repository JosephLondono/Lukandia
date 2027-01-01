"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { type CommandName, commands } from "@/commands";
import { type ActionResult, brokenRule, execute } from "@/commands/command";
import { endSession, getCurrentUser } from "@/data/auth";
import { withUser } from "@/data/with-user";

/** Guarda con el usuario de la sesión. Es lo único que recibe cambios. */
export async function runCommand(
  name: CommandName,
  form: FormData,
): Promise<ActionResult> {
  // El nombre llega del navegador: puede ser cualquier cosa.
  if (!Object.hasOwn(commands, name) || !(form instanceof FormData)) {
    return "Esa acción no existe.";
  }
  const command = commands[name];
  const login = `/login?next=${command.page}`;
  if (!(await getCurrentUser())) redirect(login);

  let problem: ActionResult;
  try {
    problem = await execute(command, form, withUser);
  } catch (error) {
    const rule = brokenRule(error);
    if (rule.endsWith("_user_id_users_id_fk")) {
      // La sesión sigue firmada, pero su usuario ya no existe.
      await endSession();
      redirect(login);
    }
    // Sin el error completo: trae los datos que se intentaron guardar.
    console.error("No se pudo guardar", { name, rule });
    return "No pudimos guardar. Inténtalo de nuevo.";
  }
  if (problem) return problem;
  revalidatePath("/", "layout");
  if (command.goTo) redirect(command.goTo);
  return null;
}
