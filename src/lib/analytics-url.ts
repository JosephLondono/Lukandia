const ID = /[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi;

/** La dirección sin identificadores ni parámetros: solo dice qué pantalla es. */
export function analyticsUrl(url: string): string {
  const { origin, pathname } = new URL(url);
  return origin + pathname.replace(ID, "[id]");
}
