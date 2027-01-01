import type { NextRequest } from "next/server";
import { getAuthClient } from "@/data/supabase";
import { isFromApp, seeOther } from "../respond";

export async function POST(request: NextRequest) {
  if (!isFromApp(request)) return new Response(null, { status: 403 });
  const supabase = await getAuthClient();
  await supabase.auth.signOut({ scope: "local" });
  // Borra las páginas guardadas: volver atrás no debe mostrar datos.
  return seeOther("/login", { "Clear-Site-Data": '"cache"' });
}
