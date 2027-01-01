const BASE = "http://app.invalid";

/** Solo acepta rutas de la propia app. Cualquier otra cosa lleva al inicio. */
export function safePath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  try {
    const url = new URL(value, BASE);
    const path = url.pathname + url.search;
    // "//otro.sitio" sería otra página, aunque empiece por "/".
    return url.origin === BASE && !path.startsWith("//") ? path : "/";
  } catch {
    return "/";
  }
}
