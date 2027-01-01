import type { Month } from "@/domain/dates";
import { monthFromUrl } from "../month-url";

export const SPANS = [6, 12] as const;
export type Span = (typeof SPANS)[number];

/** `/plan?desde=2030-03&meses=12` */
export function planHref(from: Month, span: Span): string {
  return `/plan?desde=${from.slice(0, 7)}&meses=${span}`;
}

/** Lo que pide la dirección, o seis meses desde el actual. */
export function planFromUrl(
  params: Record<string, unknown>,
  current: Month,
): { from: Month; span: Span } {
  return {
    from: monthFromUrl(params.desde) ?? current,
    span: SPANS.find((span) => String(span) === params.meses) ?? 6,
  };
}
