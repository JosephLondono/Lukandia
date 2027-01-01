"use client";

import Link from "next/link";
import { useState } from "react";
import { ActionButton, ActionForm } from "@/components/action-form";
import { MoneyField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import type { Goal } from "@/data/goals";
import { addMonths, type IsoDate, monthOf } from "@/domain/dates";
import {
  type Installment,
  payInstallment as planPayment,
  type ShortfallStrategy,
} from "@/domain/goals";
import {
  formatMoney,
  groupThousands,
  type Money,
  parseMoney,
} from "@/domain/money";
import type { Entry } from "@/domain/month-view";
import { Rejected } from "@/domain/rejected";
import { formatMonth, formatShortDate } from "@/lib/dates-es";
import { DateField } from "./entry-sheet";
import {
  payInstallment,
  postponeInstallment,
  undoInstallment,
} from "./metas/actions";
import type { Undoable } from "./undo-toast";

const strategies: { value: ShortfallStrategy; label: string }[] = [
  { value: "new-month", label: "Dejarlo en un mes nuevo, al final" },
  { value: "next", label: "Sumarlo al siguiente abono" },
  { value: "spread", label: "Repartirlo entre los que faltan" },
];

/** Un abono de una meta. Se usa igual desde Mes y desde Metas. */
export function InstallmentSheet({
  entry,
  goal,
  today,
  linkToGoal = false,
  onClose,
  onDone,
}: {
  entry: Entry;
  goal: Goal;
  today: IsoDate;
  linkToGoal?: boolean;
  onClose: () => void;
  onDone: (undoable?: Undoable) => void;
}) {
  const fields = { goalId: goal.id, id: entry.id ?? "" };
  const isClosed =
    goal.status === "cancelled" ||
    (goal.status === "done" && goal.kind === "purchase");

  return (
    <Sheet title={entry.name} onClose={onClose}>
      <p className="-mt-3 mb-5 text-sm text-muted">
        Abono de {formatMonth(entry.month)}
        {linkToGoal && (
          <>
            {" · "}
            <Link
              href={`/metas/${goal.id}`}
              className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4"
            >
              Ver la meta
            </Link>
          </>
        )}
      </p>
      {entry.status === "pending" ? (
        <>
          <PayForm
            entry={entry}
            goal={goal}
            today={today}
            onDone={() =>
              onDone({
                id: Date.now(),
                text: `Abonaste a ${goal.name}`,
                undo: undoInstallment,
                fields: { ...fields, plan: pendingAsJson(goal) },
              })
            }
          />
          <ActionButton
            action={postponeInstallment}
            fields={fields}
            onDone={() => onDone()}
            label="Este mes no pago: pasarlo al final"
          />
        </>
      ) : (
        <>
          <p>
            Pagaste {formatMoney(entry.actualAmount ?? 0)}
            {entry.paidOn && ` el ${formatShortDate(entry.paidOn)}`}.
          </p>
          {isClosed ? (
            <p className="mt-2 text-sm text-muted">
              La meta ya está cerrada, así que este pago no cambia.
            </p>
          ) : (
            <>
              <ActionButton
                action={undoInstallment}
                fields={fields}
                onDone={() => onDone()}
                label="Deshacer el pago"
              />
              <p className="mt-3 text-sm text-muted">
                Los abonos pendientes se ajustan para que todo siga sumando{" "}
                {formatMoney(goal.targetAmount)}.
              </p>
            </>
          )}
        </>
      )}
    </Sheet>
  );
}

function PayForm({
  entry,
  goal,
  today,
  onDone,
}: {
  entry: Entry;
  goal: Goal;
  today: IsoDate;
  onDone: () => void;
}) {
  const [text, setText] = useState(groupThousands(String(entry.plannedAmount)));
  return (
    <ActionForm
      action={payInstallment}
      onDone={onDone}
      submitLabel={`Pagar $ ${text || "0"}`}
      focusSubmit
    >
      <input type="hidden" name="goalId" value={goal.id} />
      <input type="hidden" name="id" value={entry.id ?? ""} />
      <MoneyField
        label="Cuánto pagaste"
        name="amount"
        value={text}
        onChange={setText}
      />
      <RearrangeFields
        entry={entry}
        goal={goal}
        today={today}
        amount={parseMoney(text)}
        rearrange={planPayment}
      />
      <DateField label="Cuándo" defaultValue={today} />
    </ActionForm>
  );
}

/**
 * Si el monto no es el planeado, pregunta a dónde va la diferencia y muestra
 * cómo quedan los demás abonos antes de confirmar.
 */
export function RearrangeFields({
  entry,
  goal,
  today,
  amount,
  rearrange,
}: {
  entry: Entry;
  goal: Goal;
  today: IsoDate;
  amount: Money | null;
  rearrange: typeof planPayment;
}) {
  const [chosen, setChosen] = useState<ShortfallStrategy>("new-month");
  const isShort = amount !== null && amount > 0 && amount < entry.plannedAmount;
  const canChoose =
    isShort &&
    goal.installments.some(
      (item) => item.status === "pending" && item.month > entry.month,
    );
  const strategy = canChoose ? chosen : "new-month";

  return (
    <>
      <input type="hidden" name="strategy" value={strategy} />
      {canChoose && (
        <fieldset>
          <legend className="mb-1 text-sm font-medium">
            ¿Qué hacemos con los{" "}
            {formatMoney(entry.plannedAmount - (amount ?? 0))} que faltan?
          </legend>
          {strategies.map(({ value, label }) => (
            <label
              key={value}
              className="flex min-h-11 cursor-pointer items-center gap-3"
            >
              <input
                type="radio"
                name="choice"
                checked={chosen === value}
                onChange={() => setChosen(value)}
                className="size-5 accent-accent"
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}
      {amount !== null && amount !== entry.plannedAmount && (
        <Preview
          result={attempt(() =>
            rearrange(
              goal.installments,
              entry.id ?? "",
              amount,
              strategy,
              addMonths(monthOf(today), 1),
            ),
          )}
        />
      )}
    </>
  );
}

function Preview({ result }: { result: Installment[] | string }) {
  if (typeof result === "string") {
    return <p className="text-sm text-danger">{result}</p>;
  }
  const pending = result.filter((item) => item.actualAmount === null);
  return (
    <div
      aria-live="polite"
      className="rounded-lg bg-surface-hover px-4 py-3 text-sm"
    >
      {pending.length === 0 ? (
        <p className="font-medium">Con este pago la completas.</p>
      ) : (
        <>
          <p className="font-medium">Así quedan los que faltan</p>
          <PlanList plan={pending} />
        </>
      )}
    </div>
  );
}

const VISIBLE = 4;

/** Los primeros abonos de un plan, y cuántos más hay. */
export function PlanList({ plan }: { plan: Installment[] }) {
  return (
    <ul className="mt-1 text-muted">
      {plan.slice(0, VISIBLE).map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: los abonos nuevos no tienen id.
        <li key={index} className="flex justify-between gap-4">
          <span>{formatMonth(item.month)}</span>
          <span className="tabular-nums">
            {formatMoney(item.plannedAmount)}
          </span>
        </li>
      ))}
      {plan.length > VISIBLE && (
        <li>
          y {plan.length - VISIBLE} más, hasta{" "}
          {formatMonth(plan[plan.length - 1].month)}
        </li>
      )}
    </ul>
  );
}

/** El resultado, o el motivo por el que no se puede. */
export function attempt<T>(work: () => T): T | string {
  try {
    return work();
  } catch (error) {
    if (error instanceof Rejected) return error.message;
    throw error;
  }
}

function pendingAsJson(goal: Goal): string {
  return JSON.stringify(
    goal.installments
      .filter((item) => item.status === "pending")
      .map(({ id, month, plannedAmount }) => ({
        id,
        month,
        amount: plannedAmount,
      })),
  );
}
