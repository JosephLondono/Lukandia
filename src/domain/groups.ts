/** Grupos iguales aunque cambien mayúsculas, tildes o espacios. */
export function groupKey(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0301\u0308]/g, "")
    .normalize("NFC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("es");
}

/**
 * Los grupos sin repetir y en orden alfabético. Si uno está escrito de varias
 * formas, queda la más usada.
 */
export function uniqueGroups(names: readonly string[]): string[] {
  const spellings = new Map<string, Map<string, number>>();
  for (const name of names) {
    const counts = spellings.get(groupKey(name)) ?? new Map<string, number>();
    counts.set(name, (counts.get(name) ?? 0) + 1);
    spellings.set(groupKey(name), counts);
  }
  return [...spellings.values()]
    .map((counts) => [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0])
    .sort((a, b) => a.localeCompare(b, "es"));
}

/** El grupo que ya existe con ese nombre, o el nombre nuevo sin espacios extra. */
export function resolveGroup(
  name: string,
  existing: readonly string[],
): string {
  const key = groupKey(name);
  return (
    uniqueGroups(existing).find((group) => groupKey(group) === key) ??
    name.trim().replace(/\s+/g, " ")
  );
}
