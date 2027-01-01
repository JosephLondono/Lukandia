import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { getAuthClient } from "./supabase";

export type User = { id: string; email: string };

/** El usuario de la sesión, ya validada, o `null` si no hay. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  // getClaims() mira la hora actual: solo puede correr al recibir la petición.
  await connection();
  const supabase = await getAuthClient();
  // getClaims() comprueba la firma de la sesión. getSession() no lo hace.
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});

/** Cierra la sesión de este navegador. */
export async function endSession(): Promise<void> {
  const supabase = await getAuthClient();
  await supabase.auth.signOut({ scope: "local" });
}

/** Para páginas privadas: sin sesión, lleva a /login. */
export async function requireUser(): Promise<User> {
  return (await getCurrentUser()) ?? redirect("/login");
}
