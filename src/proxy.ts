import { type NextRequest, NextResponse } from "next/server";
import { createAuthClient } from "@/data/supabase";

const PUBLIC_PATHS = ["/login", "/auth/", "/demo"];

/**
 * Renueva la sesión y lleva a /login a quien no la tiene. Es la primera
 * barrera, no la única: cada consulta vuelve a comprobar el usuario.
 */
export async function proxy(request: NextRequest) {
  const changes: ((response: NextResponse) => void)[] = [];
  const supabase = createAuthClient({
    getAll: () => request.cookies.getAll(),
    setAll(cookies, headers) {
      for (const { name, value } of cookies) request.cookies.set(name, value);
      changes.push((response) => {
        for (const { name, value, options } of cookies) {
          response.cookies.set(name, value, options);
        }
        for (const [name, value] of Object.entries(headers)) {
          response.headers.set(name, value);
        }
      });
    },
  });
  const { data } = await supabase.auth.getClaims();

  const response = route(request, data !== null);
  for (const apply of changes) apply(response);
  return response;
}

function route(request: NextRequest, signedIn: boolean): NextResponse {
  const { pathname, search } = request.nextUrl;
  if (signedIn && pathname === "/login") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  // Redirigir una acción la rompe: ella misma comprueba la sesión y redirige.
  const isAction =
    request.method === "POST" && request.headers.has("next-action");
  const isPublic = PUBLIC_PATHS.some((path) => pathname.startsWith(path));
  if (!signedIn && !isPublic && !isAction) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", pathname + search);
    return NextResponse.redirect(login);
  }
  // Se crea al final para que la página reciba la sesión ya renovada.
  return NextResponse.next({ request });
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|manifest\\.webmanifest$|icon\\.svg$|icon-[a-z0-9]+\\.png$|apple-icon\\.png$|api/health$).*)",
  ],
};
