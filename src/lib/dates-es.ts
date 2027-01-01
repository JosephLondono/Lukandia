import type { IsoDate, Month } from "@/domain/dates";

export const MONTH_NAMES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** Hoy en Colombia. El servidor puede estar en otra zona horaria. */
export function today(now = new Date()): IsoDate {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** `marzo de 2030` */
export function formatMonth(month: Month): string {
  return `${nameOf(month)} de ${month.slice(0, 4)}`;
}

/** `mar 2030`, para espacios pequeños. */
export function formatMonthAbbr(month: Month): string {
  return `${nameOf(month).slice(0, 3)} ${month.slice(0, 4)}`;
}

/** `16 de marzo de 2030` */
export function formatDate(date: IsoDate): string {
  return `${Number(date.slice(8))} de ${formatMonth(date)}`;
}

/** `16 de marzo`, para cuando el año es evidente. */
export function formatShortDate(date: IsoDate): string {
  return `${Number(date.slice(8))} de ${nameOf(date)}`;
}

function nameOf(date: IsoDate): string {
  return MONTH_NAMES[Number(date.slice(5, 7)) - 1];
}
