import type { Month } from "@/domain/dates";

/** `/?mes=2030-03` */
export function monthHref(month: Month): string {
  return `/?mes=${month.slice(0, 7)}`;
}

/** El mes de la dirección, o `null` si falta o no es válido. */
export function monthFromUrl(value: unknown): Month | null {
  return typeof value === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(value)
    ? `${value}-01`
    : null;
}
