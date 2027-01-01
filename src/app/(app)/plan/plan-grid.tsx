"use client";

import { type KeyboardEvent, useRef, useState } from "react";
import { Link } from "@/components/app-context";
import { formatMoneyInput } from "@/components/fields";
import type { Month } from "@/domain/dates";
import {
  formatMoney,
  groupThousands,
  type Money,
  parseMoney,
} from "@/domain/money";
import type {
  PlanCell,
  PlanItem,
  PlanRow,
  PlanSection,
  PlanTable,
} from "@/domain/plan-table";
import { formatMonth, formatMonthAbbr } from "@/lib/dates-es";
import { monthHref } from "../month-url";
import { focusCell } from "./focus-cell";

const sectionNames: Record<PlanSection["kind"], string> = {
  income: "Ingresos",
  fixed: "Gastos fijos",
  goal: "Metas",
  loose: "Gastos sueltos",
};

const sticky = "sticky left-0 z-[1] bg-background text-left";
const number = "px-3 text-right tabular-nums whitespace-nowrap";

type Editing = { cell: string; text: string };
type Handlers = {
  onEdit: (item: PlanItem, amount: Money, cell: string) => void;
  onOpen: (item: PlanItem, cell: string) => void;
};

/**
 * La tabla del PC. Solo una celda está en el orden del tabulador; entre ellas
 * se pasa con las flechas, como en una hoja de cálculo.
 */
export function PlanGrid({
  table,
  simulated,
  ...handlers
}: {
  table: PlanTable;
  simulated: Money[] | null;
} & Handlers) {
  const [active, setActive] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing | null>(null);
  const rows = table.sections.flatMap((section) => section.rows);
  const filled = new Set(
    rows.flatMap((row, r) =>
      row.cells.flatMap((cell, c) =>
        cell.items.length > 0 ? cellId(r, c) : [],
      ),
    ),
  );
  const first = filled.values().next().value;
  const tabStop = active && filled.has(active) ? active : first;

  function handleKeyDown(event: KeyboardEvent) {
    const step = steps[event.key];
    if (!step || editing) return;
    const [r, c] = (event.target as HTMLElement).id
      .split("-")
      .slice(1)
      .map(Number);
    if (Number.isNaN(r) || Number.isNaN(c)) return;
    event.preventDefault();
    // Las celdas vacías se saltan.
    let [row, column] = [r + step[0], c + step[1]];
    while (rows[row]?.cells[column]) {
      const id = cellId(row, column);
      if (filled.has(id)) return document.getElementById(id)?.focus();
      row += step[0];
      column += step[1];
    }
  }

  let index = 0;
  return (
    <div className="overflow-x-auto">
      {/* biome-ignore lint/a11y/useSemanticElements: ya es una tabla; `grid` avisa de que se usa con flechas. */}
      <table
        // biome-ignore lint/a11y/noNoninteractiveElementToInteractiveRole: se recorre con flechas, como una hoja de cálculo.
        role="grid"
        aria-label="Plan por meses"
        onKeyDown={handleKeyDown}
        className="w-full border-collapse text-sm"
      >
        <thead>
          <tr className="border-b border-border">
            <th scope="col" className={`${sticky} min-w-44 py-2 pr-3`}>
              <span className="sr-only">Concepto</span>
            </th>
            {table.months.map((month) => (
              <th key={month} scope="col" className={`${number} font-medium`}>
                <Link
                  href={monthHref(month)}
                  aria-label={`Abrir ${formatMonth(month)}`}
                  className="inline-flex h-11 items-center underline-offset-4 hover:underline"
                >
                  {formatMonthAbbr(month)}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        {table.sections.map((section) => {
          const showSimulated = section.kind === "goal" && simulated;
          if (section.rows.length === 0 && !showSimulated) return null;
          return (
            <tbody key={section.kind} className="border-b border-border">
              <tr>
                <th scope="row" className={`${sticky} py-2.5 pr-3`}>
                  {sectionNames[section.kind]}
                </th>
                {section.totals.map((total, i) => (
                  <td
                    key={table.months[i]}
                    className={`${number} font-semibold`}
                  >
                    {formatMoney(
                      total + ((showSimulated && simulated?.[i]) || 0),
                    )}
                  </td>
                ))}
              </tr>
              {section.rows.map((row) => {
                const r = index++;
                return (
                  <tr key={row.id}>
                    <th
                      scope="row"
                      className={`${sticky} max-w-56 truncate py-0 pr-3 pl-3 font-normal text-muted`}
                      title={row.name}
                    >
                      {row.name}
                    </th>
                    {row.cells.map((cell, c) => {
                      const id = cellId(r, c);
                      return (
                        <Cell
                          key={table.months[c]}
                          id={id}
                          row={row}
                          month={table.months[c]}
                          cell={cell}
                          editing={editing?.cell === id ? editing.text : null}
                          isTabStop={id === tabStop}
                          onFocus={() => setActive(id)}
                          onStart={(text) => setEditing({ cell: id, text })}
                          onStop={() => setEditing(null)}
                          {...handlers}
                        />
                      );
                    })}
                  </tr>
                );
              })}
              {showSimulated && (
                <tr className="bg-accent/10">
                  <th
                    scope="row"
                    className={`${sticky} py-2 pr-3 pl-3 font-medium text-accent italic`}
                  >
                    ¿Y si…? (sin guardar)
                  </th>
                  {simulated?.map((amount, i) => (
                    <td
                      key={table.months[i]}
                      className={`${number} font-medium text-accent italic`}
                    >
                      {amount > 0 ? formatMoney(amount) : ""}
                    </td>
                  ))}
                </tr>
              )}
            </tbody>
          );
        })}
        <tfoot>
          <TotalRow
            name="Total gastos"
            amounts={table.expenses}
            table={table}
          />
          <TotalRow
            name="Sobrante"
            amounts={table.leftover}
            table={table}
            big
          />
          <TotalRow
            name="Acumulado"
            amounts={table.accumulated}
            table={table}
          />
        </tfoot>
      </table>
    </div>
  );
}

const steps: Record<string, [row: number, column: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

function cellId(row: number, column: number): string {
  return `cell-${row}-${column}`;
}

function TotalRow({
  name,
  amounts,
  table,
  big = false,
}: {
  name: string;
  amounts: (number | null)[];
  table: PlanTable;
  big?: boolean;
}) {
  return (
    <tr className={big ? "border-y border-border text-base" : ""}>
      <th scope="row" className={`${sticky} py-2.5 pr-3`}>
        {name}
      </th>
      {amounts.map((amount, i) => (
        <td
          key={table.months[i]}
          className={`${number} font-semibold ${amount !== null && amount < 0 ? "bg-danger/10 text-danger" : ""}`}
        >
          {amount === null ? "" : formatMoney(amount)}
        </td>
      ))}
    </tr>
  );
}

const button =
  "flex min-h-10 w-full items-center justify-end rounded px-3 tabular-nums whitespace-nowrap cursor-pointer hover:bg-surface-hover";

function Cell({
  id,
  row,
  month,
  cell,
  editing,
  isTabStop,
  onFocus,
  onStart,
  onStop,
  onEdit,
  onOpen,
}: {
  id: string;
  row: PlanRow;
  month: Month;
  cell: PlanCell;
  /** Lo escrito al empezar a editar, o `null` si no se está editando. */
  editing: string | null;
  isTabStop: boolean;
  onFocus: () => void;
  onStart: (text: string) => void;
  onStop: () => void;
} & Handlers) {
  const [item, ...others] = cell.items;
  if (!item) return <td className="p-0" />;

  const shared = { id, onFocus, tabIndex: isTabStop ? 0 : -1 };
  const label = `${row.name}, ${formatMonth(month)}`;
  const amount = formatMoney(cell.amount);

  if (others.length > 0) {
    return (
      <td className="p-0">
        <Link
          {...shared}
          href={monthHref(month)}
          aria-label={`${label}: ${amount} en ${cell.items.length} registros. Abrir el mes`}
          className={button}
        >
          {amount}
          <span aria-hidden="true" className="ml-1 text-xs text-muted">
            ×{cell.items.length}
          </span>
        </Link>
      </td>
    );
  }

  const status =
    item.type === "income" ? item.income.status : item.entry.status;
  if (status !== "pending") {
    const isSkipped = status === "skipped";
    return (
      <td className="p-0">
        <button
          {...shared}
          type="button"
          onClick={() => onOpen(item, id)}
          aria-label={`${label}: ${isSkipped ? "omitido" : `${amount}, ${status === "paid" ? "pagado" : "recibido"}`}. Ver detalle`}
          className={`${button} text-muted`}
        >
          {isSkipped ? "Omitido" : `✓ ${amount}`}
        </button>
      </td>
    );
  }

  if (editing !== null) {
    return (
      <td className="p-0">
        <AmountInput
          label={`${label}: valor nuevo`}
          initial={editing}
          onCancel={() => {
            onStop();
            focusCell(id);
          }}
          onCommit={(value, withKeyboard) => {
            onStop();
            if (withKeyboard) focusCell(id);
            if (value !== cell.amount) onEdit(item, value, id);
          }}
        />
      </td>
    );
  }
  return (
    <td className="p-0">
      <button
        {...shared}
        type="button"
        onClick={() => onStart(groupThousands(String(cell.amount)))}
        onKeyDown={(event) => {
          // Escribir un número reemplaza el valor, como en Excel.
          if (!/^\d$/.test(event.key) || event.ctrlKey || event.metaKey) return;
          event.preventDefault();
          onStart(event.key);
        }}
        aria-label={`${label}: ${amount}, pendiente. Editar`}
        className={button}
      >
        {amount}
      </button>
    </td>
  );
}

/** Enter o salir del campo guardan; Escape descarta. */
function AmountInput({
  label,
  initial,
  onCommit,
  onCancel,
}: {
  label: string;
  initial: string;
  onCommit: (amount: Money, withKeyboard: boolean) => void;
  onCancel: () => void;
}) {
  // Al cerrarse, el campo también pierde el foco: solo cuenta la primera vez.
  const isClosed = useRef(false);

  function finish(input: HTMLInputElement, withKeyboard: boolean) {
    if (isClosed.current) return;
    const amount = parseMoney(input.value);
    if (amount === null && withKeyboard) {
      input.setCustomValidity("Escribe un monto válido.");
      input.reportValidity();
      return;
    }
    isClosed.current = true;
    if (amount === null) onCancel();
    else onCommit(amount, withKeyboard);
  }

  return (
    <input
      ref={(input) => {
        if (!input || input === document.activeElement) return;
        input.focus();
        // Con un solo dígito se empezó a escribir encima: el cursor va al final.
        if (initial.length > 1) input.select();
      }}
      aria-label={label}
      defaultValue={initial}
      inputMode="numeric"
      autoComplete="off"
      onChange={(event) => {
        event.currentTarget.setCustomValidity("");
        formatMoneyInput(event.currentTarget);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") {
          // Sin esto, el mismo Enter pulsaría el botón de la hoja que se abre.
          event.preventDefault();
          finish(event.currentTarget, true);
        }
        if (event.key === "Escape") {
          isClosed.current = true;
          onCancel();
        }
      }}
      onBlur={(event) => finish(event.currentTarget, false)}
      className="h-10 w-full min-w-28 rounded border border-accent bg-surface px-3 text-right tabular-nums"
    />
  );
}
