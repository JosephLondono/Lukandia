import type { NextRequest } from "next/server";
import { endSession } from "@/data/auth";
import { isFromApp, seeOther } from "../respond";

export async function POST(request: NextRequest) {
  if (!isFromApp(request)) return new Response(null, { status: 403 });
  await endSession();
  // Borra las páginas guardadas: volver atrás no debe mostrar datos.
  return seeOther("/login", { "Clear-Site-Data": '"cache"' });
}
