"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/button";
import { MoneyField, MonthSelect, TextField } from "@/components/fields";
import type { Goal } from "@/data/goals";
import { addMonths, type IsoDate, type Month, monthOf } from "@/domain/dates";
import { goalProgress, type Installment, rebalance } from "@/domain/goals";
import { formatMoney, groupThousands, parseMoney } from "@/domain/money";
import { attempt } from "../../installment-sheet";
import { editGoal } from "../actions";

/** Un abono pendiente mientras se edita. `key` no cambia al moverlo. */
type Row = { key: number; id: string | null; month: Month; amount: string };

/** Total y abonos pendientes. Solo se guarda cuando todo cuadra. */
export function EditGoalForm({
  goal,
  today,
  onDone,
}: {
  goal: Goal;
  today: IsoDate;
  onDone: () => void;
}) {
  const paid = goal.installments.filter((item) => item.status === "paid");
  const [total, setTotal] = useState(groupThousands(String(goal.targetAmount)));
  const [nextKey, setNextKey] = useState(goal.installments.length);
  const [rows, setRows] = useState<Row[]>(() =>
    goal.installments
      .filter((item) => item.status === "pending")
      .map((item, key) => toRow(item, key)),
  );
  const [problem, setProblem] = useState<string | null>(null);

  const target = parseMoney(total) ?? 0;
  const pending: Installment[] = rows.map(({ id, month, amount }) => ({
    id,
    month,
    plannedAmount: parseMoney(amount) ?? 0,
    actualAmount: null,
  }));
  const { unplanned } = goalProgress(target, [...paid, ...pending]);
  const nextMonth = addMonths(monthOf(today), 1);

  function change(key: number, changes: Partial<Row>) {
    setProblem(null);
    setRows(rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  }

  function fix(strategy: "spread" | "new-month") {
    const result = attempt(() =>
      rebalance(
        // Los que están en cero no deben recibir ni conservarse.
        [...paid, ...pending.filter((item) => item.plannedAmount > 0)],
        target,
        strategy,
        nextMonth,
      ),
    );
    if (typeof result === "string") return setProblem(result);
    const fixed = result.filter((item) => item.actualAmount === null);
    setProblem(null);
    setRows(fixed.map((item, index) => toRow(item, nextKey + index)));
    setNextKey(nextKey + fixed.length);
  }

  return (
    <ActionForm
      action={editGoal}
      onDone={onDone}
      submitLabel="Guardar"
      disabled={unplanned !== 0}
    >
      <input type="hidden" name="goalId" value={goal.id} />
      <input
        type="hidden"
        name="plan"
        value={JSON.stringify(
          pending.map(({ id, month, plannedAmount }) => ({
            id,
            month,
            amount: plannedAmount,
          })),
        )}
      />
      <TextField
        label="Nombre"
        name="name"
        defaultValue={goal.name}
        maxLength={60}
        required
      />
      <MoneyField
        label="Total"
        name="targetAmount"
        value={total}
        onChange={(value) => {
          setProblem(null);
          setTotal(value);
        }}
      />
      {paid.length > 0 && (
        <p className="-mt-3 text-sm text-muted">
          Ya abonaste {formatMoney(goalProgress(goal.targetAmount, paid).paid)}.
          Eso no cambia.
        </p>
      )}

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Abonos que faltan</legend>
        <ul className="flex flex-col gap-3">
          {rows.map((row, index) => (
            <li
              key={row.key}
              className="grid grid-cols-[1fr_1fr_auto] items-center gap-2"
            >
              <MonthSelect
                label={`Mes del abono ${index + 1}`}
                value={row.month}
                from={monthOf(today)}
                onChange={(month) => change(row.key, { month })}
              />
              <MoneyField
                label={`Monto del abono ${index + 1}`}
                value={row.amount}
                onChange={(amount) => change(row.key, { amount })}
                compact
              />
              <button
                type="button"
                aria-label={`Quitar el abono ${index + 1}`}
                onClick={() => setRows(rows.filter((r) => r.key !== row.key))}
                className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-hover"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                  className="size-5 fill-none stroke-current stroke-2 [stroke-linecap:round]"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      </fieldset>

      {unplanned !== 0 && (
        <div
          role="alert"
          className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3"
        >
          <p className="text-sm font-medium">
            {unplanned > 0
              ? `Faltan ${formatMoney(unplanned)} por planear.`
              : `Planeaste ${formatMoney(-unplanned)} de más.`}
          </p>
          <div className="mt-3 grid gap-2">
            {unplanned > 0 ? (
              <>
                {rows.length > 0 && (
                  <Button variant="secondary" onClick={() => fix("spread")}>
                    Repartirlo entre los abonos
                  </Button>
                )}
                <Button variant="secondary" onClick={() => fix("new-month")}>
                  Dejarlo en un mes nuevo
                </Button>
              </>
            ) : (
              <Button variant="secondary" onClick={() => fix("spread")}>
                Descontarlo desde el final
              </Button>
            )}
          </div>
          {problem && <p className="mt-2 text-sm text-danger">{problem}</p>}
        </div>
      )}
    </ActionForm>
  );
}

function toRow(item: Installment, key: number): Row {
  return {
    key,
    id: item.id,
    month: item.month,
    amount: groupThousands(String(item.plannedAmount)),
  };
}
