import "server-only";
import {
  type CookieMethodsServer,
  type CookieOptions,
  createServerClient,
} from "@supabase/ssr";
import { cookies } from "next/headers";
import { getEnv } from "@/env";

/** `httpOnly`: el código de la página no puede leer la sesión. */
export const secureCookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} satisfies CookieOptions;

/** Solo para login y sesión. Las consultas van con `withUser()`. */
export function createAuthClient(cookieMethods: CookieMethodsServer) {
  const env = getEnv();
  return createServerClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
    cookies: cookieMethods,
    cookieOptions: secureCookie,
  });
}

/** Cliente para páginas y rutas. Se crea uno por petición. */
export async function getAuthClient() {
  const store = await cookies();
  return createAuthClient({
    getAll: () => store.getAll(),
    setAll(changes) {
      try {
        for (const { name, value, options } of changes) {
          store.set(name, value, options);
        }
      } catch {
        // Una página no puede escribir cookies. La sesión la renueva proxy.ts.
      }
    },
  });
}
