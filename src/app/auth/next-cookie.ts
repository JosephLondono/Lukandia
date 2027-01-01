import "server-only";
import { cookies } from "next/headers";
import { secureCookie } from "@/data/supabase";
import { safePath } from "@/lib/safe-path";

// Recuerda la página que se quería abrir mientras se pasa por Google.
const NAME = "lukandia-next";

export async function rememberNext(value: unknown): Promise<void> {
  (await cookies()).set(NAME, safePath(value), {
    ...secureCookie,
    maxAge: 600,
  });
}

export async function takeNext(): Promise<string> {
  const store = await cookies();
  const path = safePath(store.get(NAME)?.value);
  store.delete(NAME);
  return path;
}
