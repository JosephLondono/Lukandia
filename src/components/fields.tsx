"use client";

import { type ComponentProps, type ReactNode, useId } from "react";
import { addMonths, type Month } from "@/domain/dates";
import { groupThousands } from "@/domain/money";
import { formatMonthAbbr, MONTH_NAMES } from "@/lib/dates-es";

const control =
  "h-12 w-full rounded-lg border border-border bg-background px-3 text-base";

export function TextField({
  label,
  hint,
  ...props
}: ComponentProps<"input"> & { label: string; hint?: string }) {
  const id = useId();
  return (
    <div>
      <FieldLabel htmlFor={id} hint={hint}>
        {label}
      </FieldLabel>
      <input id={id} autoComplete="off" {...props} className={control} />
    </div>
  );
}

/** Pone los puntos de miles en lo escrito, sin mover el cursor de su número. */
export function formatMoneyInput(input: HTMLInputElement): string {
  const before = input.value.slice(0, input.selectionStart ?? undefined);
  const digits = before.replace(/\D/g, "").length;
  const text = groupThousands(input.value).slice(0, 15);
  let position = 0;
  for (let seen = 0; seen < digits && position < text.length; position++) {
    if (text[position] !== ".") seen++;
  }
  input.value = text;
  input.setSelectionRange(position, position);
  return text;
}

/** Teclado numérico, con los puntos de miles mientras se escribe. */
export function MoneyField({
  label,
  name,
  value,
  onChange,
  compact = false,
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  /** Para listas: más baja y con la etiqueta solo para lectores de pantalla. */
  compact?: boolean;
}) {
  const id = useId();

  return (
    <div>
      {!compact && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <div className="relative">
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-3 flex items-center text-muted ${compact ? "" : "text-xl"}`}
        >
          $
        </span>
        <input
          id={id}
          name={name}
          value={value}
          onChange={(event) => onChange(formatMoneyInput(event.currentTarget))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="0"
          required
          aria-label={compact ? label : undefined}
          className={`${control} tabular-nums ${compact ? "pl-7" : "h-14 pl-8 text-xl"}`}
        />
      </div>
    </div>
  );
}

/** Mes y año en dos listas: el selector de mes no existe en todo navegador. */
export function MonthField({
  label,
  name,
  value,
  min,
  onChange,
}: {
  label: string;
  name: string;
  value: Month;
  /** El primer mes que se puede elegir. */
  min?: Month;
  onChange: (month: Month) => void;
}) {
  const year = Number(value.slice(0, 4));
  const first = min ? Number(min.slice(0, 4)) : year - 5;
  const years = Array.from(
    { length: Math.max(year, first) + 10 - first },
    (_, i) => String(first + i),
  );

  function changeMonth(number: string) {
    const month = `${value.slice(0, 4)}-${number}-01`;
    // En diciembre, elegir "enero" es el del año siguiente.
    onChange(min && month < min ? addMonths(month, 12) : month);
  }

  function changeYear(year: string) {
    const month = `${year}-${value.slice(5)}`;
    onChange(min && month < min ? min : month);
  }

  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <input type="hidden" name={name} value={value} />
      <div className="grid grid-cols-[3fr_2fr] gap-3">
        <select
          aria-label={`${label}: mes`}
          value={value.slice(5, 7)}
          onChange={(event) => changeMonth(event.target.value)}
          className={control}
        >
          {MONTH_NAMES.map((month, index) => (
            <option key={month} value={String(index + 1).padStart(2, "0")}>
              {month}
            </option>
          ))}
        </select>
        <select
          aria-label={`${label}: año`}
          value={value.slice(0, 4)}
          onChange={(event) => changeYear(event.target.value)}
          className={control}
        >
          {years.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      </div>
    </fieldset>
  );
}

/** Un mes en una sola lista, para usar en filas. */
export function MonthSelect({
  label,
  value,
  from,
  count = 144,
  onChange,
}: {
  label: string;
  value: Month;
  /** Primer mes de la lista; si el actual es anterior, empieza en ese. */
  from: Month;
  /** Cuántos meses ofrece. */
  count?: number;
  onChange: (month: Month) => void;
}) {
  const first = value < from ? value : from;
  const months = Array.from({ length: count }, (_, i) => addMonths(first, i));
  if (!months.includes(value)) months.push(value);
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={control}
    >
      {months.map((month) => (
        <option key={month} value={month}>
          {formatMonthAbbr(month)}
        </option>
      ))}
    </select>
  );
}

function FieldLabel({
  htmlFor,
  hint,
  children,
}: {
  htmlFor: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-medium">
      {children}
      {hint && <span className="font-normal text-muted"> · {hint}</span>}
    </label>
  );
}
