import type { NextRequest } from "next/server";
import { getAuthClient } from "@/data/supabase";
import { rememberNext } from "../next-cookie";
import { backToLogin, isFromApp, seeOther } from "../respond";

export async function POST(request: NextRequest) {
  if (!isFromApp(request)) return new Response(null, { status: 403 });
  await rememberNext((await request.formData()).get("next"));

  const supabase = await getAuthClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: new URL("/auth/callback", request.nextUrl.origin).href,
      queryParams: { prompt: "select_account" },
    },
  });
  return error ? backToLogin("failed") : seeOther(data.url);
}
