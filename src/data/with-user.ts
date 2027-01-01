import "server-only";
import { getCurrentUser, type User } from "./auth";
import { getDb } from "./db";
import { runAsUser, type Transaction } from "./run-as-user";

/** Única forma de consultar datos: siempre con el usuario de la sesión. */
export async function withUser<T>(
  work: (tx: Transaction, user: User) => Promise<T>,
): Promise<T> {
  const user = await getCurrentUser();
  if (!user) throw new Error("No hay una sesión activa");
  return runAsUser(getDb(), user.id, (tx) => work(tx, user));
}
