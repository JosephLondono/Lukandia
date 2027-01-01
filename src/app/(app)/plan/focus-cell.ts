/** Después de que React quite la hoja o el campo. */
export function focusCell(id: string): void {
  requestAnimationFrame(() => document.getElementById(id)?.focus());
}
