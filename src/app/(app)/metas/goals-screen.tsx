"use client";

import { useState } from "react";
import { Link } from "@/components/app-context";
import { Button } from "@/components/button";
import { Sheet } from "@/components/sheet";
import type { Goal } from "@/data/goals";
import { type IsoDate, type Month, monthOf } from "@/domain/dates";
import { goalProgress, lastPendingMonth } from "@/domain/goals";
import { formatMoney } from "@/domain/money";
import { isLate } from "@/domain/month-overview";
import { formatMonth } from "@/lib/dates-es";
import { closedText, kindLabels, ProgressBar } from "./goal-progress";
import { NewGoalForm } from "./new-goal-form";

export function GoalsHeader() {
  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Metas</h1>
      <p className="mt-1 text-muted">Deudas, ahorros y compras.</p>
    </>
  );
}

export function GoalsScreen({
  goals,
  leftovers,
  today,
}: {
  goals: Goal[];
  leftovers: Record<Month, number>;
  today: IsoDate;
}) {
  const [adding, setAdding] = useState(false);
  const close = () => setAdding(false);
  const active = goals.filter((goal) => goal.status === "active");
  const closed = goals.filter((goal) => goal.status !== "active");

  return (
    <div className="mt-6">
      {active.length === 0 && (
        <p className="text-muted">
          {closed.length > 0
            ? "No tienes metas activas."
            : "Agrega lo que debes, lo que quieres ahorrar o algo que quieres comprar, y Lukandia lo reparte por meses."}
        </p>
      )}
      <ul className="flex flex-col gap-3">
        {active.map((goal) => (
          <li key={goal.id}>
            <ActiveGoal goal={goal} today={today} />
          </li>
        ))}
      </ul>

      <Button className="mt-6 w-full md:w-auto" onClick={() => setAdding(true)}>
        Agregar meta
      </Button>

      {closed.length > 0 && (
        <details className="mt-8">
          <summary className="flex h-12 cursor-pointer items-center text-sm text-muted">
            Cerradas ({closed.length})
          </summary>
          <ul className="divide-y divide-border border-y border-border">
            {closed.map((goal) => (
              <li key={goal.id}>
                <Link
                  href={`/metas/${goal.id}`}
                  className="flex min-h-14 flex-col justify-center py-2 hover:bg-surface-hover"
                >
                  <span className="break-words">{goal.name}</span>
                  <span className="text-sm text-muted">{closedText(goal)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      {adding && (
        <Sheet title="Agregar meta" onClose={close}>
          <NewGoalForm
            leftovers={leftovers}
            month={monthOf(today)}
            onDone={close}
          />
        </Sheet>
      )}
    </div>
  );
}

function ActiveGoal({ goal, today }: { goal: Goal; today: IsoDate }) {
  const { paid, remaining } = goalProgress(
    goal.targetAmount,
    goal.installments,
  );
  const last = lastPendingMonth(goal.installments);
  const late = goal.installments.some((item) => isLate(item, today));
  const total = formatMoney(goal.targetAmount);

  return (
    <Link
      href={`/metas/${goal.id}`}
      className="block rounded-xl border border-border bg-surface px-4 py-4 hover:bg-surface-hover"
    >
      <span className="flex items-baseline justify-between gap-4">
        <span className="min-w-0 font-medium break-words">{goal.name}</span>
        <span className="shrink-0 text-sm text-muted">
          {kindLabels[goal.kind]}
        </span>
      </span>
      <span className="mt-1 mb-3 block tabular-nums">
        {goal.kind === "debt"
          ? `Debes ${formatMoney(remaining)} de ${total}`
          : `Llevas ${formatMoney(paid)} de ${total}`}
      </span>
      <ProgressBar goal={goal} />
      <span className="mt-2 block text-sm text-muted">
        {late && <span className="text-danger">Atrasado · </span>}
        {last ? `Termina en ${formatMonth(last)}` : "Ya puedes comprarlo"}
      </span>
    </Link>
  );
}
