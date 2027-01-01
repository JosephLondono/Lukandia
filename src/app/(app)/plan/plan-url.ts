import {
  addMonths,
  countMonths,
  type Month,
  type MonthRange,
} from "@/domain/dates";
import { monthFromUrl } from "../month-url";

/** Más meses no caben de forma útil en la tabla. */
export const MAX_MONTHS = 24;

/** `/plan?desde=2030-03&hasta=2030-08` */
export function planHref({ from, to }: MonthRange): string {
  return `/plan?desde=${from.slice(0, 7)}&hasta=${to.slice(0, 7)}`;
}

/** Seis meses desde el actual: lo que se ve al abrir el plan. */
export function nextMonths(current: Month, count: number): MonthRange {
  return { from: current, to: addMonths(current, count - 1) };
}

/** El rango de la dirección, o el inicial si falta o no es válido. */
export function planFromUrl(
  params: Record<string, unknown>,
  current: Month,
): MonthRange {
  const from = monthFromUrl(params.desde);
  const to = monthFromUrl(params.hasta);
  if (!from || !to || to < from) return nextMonths(current, 6);
  return limit({ from, to });
}

/**
 * Cambia un extremo del rango. Si queda al revés, el otro extremo se mueve al
 * mismo mes; si queda muy largo, se acerca.
 */
export function moveEnd(
  range: MonthRange,
  end: "from" | "to",
  month: Month,
): MonthRange {
  if (end === "from") {
    return limit({ from: month, to: month > range.to ? month : range.to });
  }
  const from = month < range.from ? month : range.from;
  const earliest = addMonths(month, 1 - MAX_MONTHS);
  return { from: from < earliest ? earliest : from, to: month };
}

/** El mismo tamaño de rango, justo antes (-1) o justo después (1). */
export function shiftRange(range: MonthRange, direction: 1 | -1): MonthRange {
  const count = countMonths(range) * direction;
  return { from: addMonths(range.from, count), to: addMonths(range.to, count) };
}

function limit({ from, to }: MonthRange): MonthRange {
  const latest = addMonths(from, MAX_MONTHS - 1);
  return { from, to: to > latest ? latest : to };
}
