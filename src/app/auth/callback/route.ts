import type { NextRequest } from "next/server";
import { endSession } from "@/data/auth";
import { getAuthClient } from "@/data/supabase";
import { takeNext } from "../next-cookie";
import { backToLogin, type LoginError, seeOther } from "../respond";

/** Regreso de Google, pasando por Supabase. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  if (!code) {
    const reason = reasonFrom(params);
    if (reason === "not-allowed" && isSigningIn(request)) {
      // Se intentó con otra cuenta: no debe seguir abierta la anterior.
      await endSession();
    }
    return backToLogin(reason);
  }

  const supabase = await getAuthClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  return error ? backToLogin("failed") : seeOther(await takeNext());
}

/** Solo si el ingreso empezó aquí: un enlace ajeno no debe cerrar la sesión. */
function isSigningIn(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some(({ name }) => name.endsWith("-code-verifier"));
}

function reasonFrom(params: URLSearchParams): LoginError {
  // Texto que devuelve app_private.before_user_created.
  if (params.get("error_description")?.includes("email_not_allowed")) {
    return "not-allowed";
  }
  return params.get("error") === "access_denied" ? "cancelled" : "failed";
}
