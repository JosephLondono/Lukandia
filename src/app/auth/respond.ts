import "server-only";

export type LoginError = "cancelled" | "not-allowed" | "failed";

/** 303: después de enviar un formulario, el navegador abre la página con GET. */
export function seeOther(location: string, headers?: HeadersInit): Response {
  const response = new Response(null, { status: 303, headers });
  response.headers.set("Location", location);
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export function backToLogin(error: LoginError): Response {
  return seeOther(`/login?error=${error}`);
}

/** Evita que otra página envíe estos formularios en nombre del usuario. */
export function isFromApp(request: Request): boolean {
  return request.headers.get("Sec-Fetch-Site") === "same-origin";
}
