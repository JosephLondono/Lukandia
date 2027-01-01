"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { type ActionResult, useAction } from "@/components/action-form";
import { Button } from "@/components/button";
import type { Goal } from "@/data/goals";
import { type IsoDate, type Month, monthOf } from "@/domain/dates";
import { formatMoney, type Money } from "@/domain/money";
import { entryKey, incomeKey, type Recurring } from "@/domain/month-view";
import {
  type PlanItem,
  type PlanTable,
  withSimulation,
} from "@/domain/plan-table";
import type { SalaryRate } from "@/domain/salary";
import { formatMonth } from "@/lib/dates-es";
import { correctPendingExpense, correctPendingIncome } from "../actions";
import { ItemSheet } from "../item-sheet";
import { useGoalDraft } from "../metas/new-goal-form";
import { monthHref } from "../month-url";
import { type Undoable, UndoToast } from "../undo-toast";
import { ChangeSheet } from "./change-sheet";
import { focusCell } from "./focus-cell";
import { PlanGrid } from "./plan-grid";
import { Simulation } from "./simulation";

/** Una hoja abierta. `cell` es a dónde vuelve el foco al cerrarla. */
type Open = { item: PlanItem; amount: Money | null; cell: string };

export function PlanScreen({
  table,
  leftovers,
  goals,
  recurring,
  salaryRates,
  today,
}: {
  table: PlanTable;
  /** Sobrante de cada mes futuro, también los que no se ven. */
  leftovers: Record<Month, number>;
  goals: Goal[];
  recurring: readonly Recurring[];
  salaryRates: readonly SalaryRate[];
  today: IsoDate;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  const [simulating, setSimulating] = useState(false);
  const draft = useGoalDraft(monthOf(today));
  const saving = useAction(saveLoose, () => {});

  const plan = simulating && Array.isArray(draft.plan) ? draft.plan : [];
  const shown = withSimulation(table, plan);
  const isEmpty = table.sections.every((section) => section.rows.length === 0);

  const close = () => setOpen(null);
  useEffect(() => {
    // Al cerrar la hoja, el foco vuelve a la celda.
    if (open) return () => focusCell(open.cell);
  }, [open]);

  function handleEdit(item: PlanItem, amount: Money, cell: string) {
    const isLoose =
      item.type === "income"
        ? item.income.kind === "extra"
        : !item.entry.recurringExpenseId && !item.entry.goalId;
    if (isLoose) saving.run(looseFields(item, amount));
    else setOpen({ item, amount, cell });
  }

  return (
    <>
      {isEmpty && (
        <p className="mb-6 text-muted">
          No hay nada en estos meses. Registra tu{" "}
          <Link
            href="/ajustes"
            className="text-foreground underline underline-offset-4"
          >
            salario y gastos fijos
          </Link>{" "}
          para ver cómo vienen.
        </p>
      )}

      <MonthList table={shown} />
      <div className="hidden md:block">
        <PlanGrid
          table={shown}
          simulated={plan.length > 0 ? shown.simulated : null}
          onEdit={handleEdit}
          onOpen={(item, cell) => setOpen({ item, amount: null, cell })}
        />
        <p className="mt-3 text-sm text-muted">
          ✓ es pagado o recibido; lo demás está pendiente. Haz clic en un valor
          pendiente para cambiarlo, o usa las flechas, Enter y Escape.
        </p>
      </div>
      <output className="mt-2 block min-h-6 text-sm">
        {saving.pending && "Guardando…"}
        {saving.error && <span className="text-danger">{saving.error}</span>}
      </output>

      {simulating ? (
        <Simulation
          draft={draft}
          leftovers={leftovers}
          onClose={() => setSimulating(false)}
        />
      ) : (
        <Button
          variant="secondary"
          className="mt-2 w-full md:w-auto"
          onClick={() => setSimulating(true)}
        >
          ¿Y si…? Probar una meta nueva
        </Button>
      )}

      {open && open.amount === null && (
        <ItemSheet
          item={open.item}
          goals={goals}
          today={today}
          onClose={close}
          onDone={(done) => {
            close();
            setUndoable(done ?? null);
          }}
        />
      )}
      {open && open.amount !== null && (
        <ChangeSheet
          item={open.item}
          amount={open.amount}
          goals={goals}
          recurring={recurring}
          salaryRates={salaryRates}
          today={today}
          onClose={close}
        />
      )}
      {undoable && !open && (
        <UndoToast
          key={undoable.id}
          undoable={undoable}
          onClose={() => setUndoable(null)}
        />
      )}
    </>
  );
}

/** En el celular, un mes por línea. Al tocarlo se abre en Mes. */
function MonthList({ table }: { table: PlanTable }) {
  return (
    <ul className="divide-y divide-border border-y border-border md:hidden">
      {table.months.map((month, i) => {
        const leftover = table.leftover[i];
        return (
          <li key={month}>
            <Link
              href={monthHref(month)}
              className="flex items-center justify-between gap-4 py-3"
            >
              <span>
                <span className="inline-block font-medium first-letter:uppercase">
                  {formatMonth(month)}
                </span>
                <span className="block text-sm text-muted tabular-nums">
                  Entran {formatMoney(table.income[i])}
                </span>
                <span className="block text-sm text-muted tabular-nums">
                  Salen {formatMoney(table.expenses[i])}
                </span>
              </span>
              <span className="shrink-0 text-right">
                <span className="block text-sm text-muted">
                  {leftover < 0 ? "Te falta" : "Te sobra"}
                </span>
                <span
                  className={`font-semibold tabular-nums ${leftover < 0 ? "text-danger" : ""}`}
                >
                  {formatMoney(leftover)}
                </span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Un gasto suelto o un ingreso extra se guardan sin preguntar nada más. */
async function saveLoose(data: FormData): Promise<ActionResult> {
  return data.get("type") === "income"
    ? correctPendingIncome(data)
    : correctPendingExpense(data);
}

function looseFields(item: PlanItem, amount: Money): FormData {
  const data = new FormData();
  data.set("type", item.type);
  data.set("amount", String(amount));
  if (item.type === "income") {
    data.set("month", item.income.month);
    data.set("key", incomeKey(item.income));
    data.set("name", item.income.name);
  } else {
    data.set("month", item.entry.month);
    data.set("key", entryKey(item.entry));
    data.set("dueOn", item.entry.dueOn ?? "");
  }
  return data;
}
