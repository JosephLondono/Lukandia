"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useTransition } from "react";
import { Link, useApp, withBase } from "@/components/app-context";
import { MonthSelect } from "@/components/fields";
import {
  addMonths,
  countMonths,
  type Month,
  type MonthRange,
  semesterOf,
} from "@/domain/dates";
import {
  MAX_MONTHS,
  moveStart,
  nextMonths,
  planHref,
  shiftRange,
} from "./plan-url";

const link =
  "inline-flex h-12 items-center rounded-lg px-3 text-sm hover:bg-surface-hover";

/** Qué meses se ven: un rango propio, un semestre o los próximos meses. */
export function RangePicker({
  range,
  current,
}: {
  range: MonthRange;
  current: Month;
}) {
  const router = useRouter();
  const { base } = useApp();
  const [pending, startTransition] = useTransition();
  // Las listas muestran lo elegido mientras carga la tabla.
  const [shown, setShown] = useOptimistic(range);
  const semester = semesterOf(current);
  const count = countMonths(shown);

  function change(next: MonthRange) {
    startTransition(() => {
      setShown(next);
      router.push(withBase(base, planHref(next)));
    });
  }

  const presets = [
    { label: "Próximos 6 meses", range: nextMonths(current, 6) },
    { label: "Este semestre", range: semester },
    { label: "Próximo semestre", range: shiftRange(semester, 1) },
    { label: "Próximos 12 meses", range: nextMonths(current, 12) },
  ];

  return (
    <div className="mt-4 mb-4">
      <fieldset className="flex flex-wrap items-end gap-3">
        <legend className="sr-only">Meses que quieres ver</legend>
        <End
          label="Desde"
          value={shown.from}
          first={addMonths(current, -60)}
          onChange={(month) => change(moveStart(shown, month))}
        />
        <End
          label="Hasta"
          value={shown.to}
          // Solo meses válidos: nunca antes de "Desde".
          first={shown.from}
          count={MAX_MONTHS}
          onChange={(month) => change({ from: shown.from, to: month })}
        />
        <output className="flex h-12 items-center text-sm text-muted">
          {pending ? "Cargando…" : count === 1 ? "1 mes" : `${count} meses`}
        </output>
      </fieldset>
      <nav
        aria-label="Otros meses"
        className="-mx-3 mt-1 flex flex-wrap items-center"
      >
        <Link href={planHref(shiftRange(range, -1))} className={link}>
          Anteriores
        </Link>
        <Link href={planHref(shiftRange(range, 1))} className={link}>
          Siguientes
        </Link>
        {presets.map((preset) => (
          <Link
            key={preset.label}
            href={planHref(preset.range)}
            aria-current={
              planHref(preset.range) === planHref(range) ? "true" : undefined
            }
            className={`${link} text-muted aria-[current]:font-semibold aria-[current]:text-accent`}
          >
            {preset.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

function End({
  label,
  value,
  first,
  count,
  onChange,
}: {
  label: string;
  value: Month;
  first: Month;
  count?: number;
  onChange: (month: Month) => void;
}) {
  return (
    <div className="w-36">
      <p aria-hidden="true" className="mb-1.5 text-sm font-medium">
        {label}
      </p>
      <MonthSelect
        label={label}
        value={value}
        from={first}
        count={count}
        onChange={onChange}
      />
    </div>
  );
}
