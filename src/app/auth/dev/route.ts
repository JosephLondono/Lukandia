import type { NextRequest } from "next/server";
import { getAuthClient } from "@/data/supabase";
import { safePath } from "@/lib/safe-path";
import { backToLogin, isFromApp, seeOther } from "../respond";

/**
 * Entra con el usuario de supabase/seed.sql, para probar las pantallas sin
 * Google. Solo existe con `bun run dev`.
 */
export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return new Response(null, { status: 404 });
  }
  if (!isFromApp(request)) return new Response(null, { status: 403 });
  const next = safePath((await request.formData()).get("next"));

  const supabase = await getAuthClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: "prueba@lukandia.test",
    password: "prueba-local",
  });
  return error ? backToLogin("failed") : seeOther(next);
}
