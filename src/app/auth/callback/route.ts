import type { NextRequest } from "next/server";
import { getAuthClient } from "@/data/supabase";
import { takeNext } from "../next-cookie";
import { backToLogin, type LoginError, seeOther } from "../respond";

/** Regreso de Google, pasando por Supabase. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  if (!code) return backToLogin(reasonFrom(params));

  const supabase = await getAuthClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return error ? backToLogin("failed") : seeOther(await takeNext());
}

function reasonFrom(params: URLSearchParams): LoginError {
  // Texto que devuelve app_private.before_user_created.
  if (params.get("error_description")?.includes("email_not_allowed")) {
    return "not-allowed";
  }
  return params.get("error") === "access_denied" ? "cancelled" : "failed";
}
