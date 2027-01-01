"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { MoneyField, MonthField, TextField } from "@/components/fields";
import type { Month } from "@/domain/dates";
import {
  type GoalKind,
  type Installment,
  planByAmount,
  planInstallments,
} from "@/domain/goals";
import { formatMoney, parseMoney } from "@/domain/money";
import { formatMonth } from "@/lib/dates-es";
import { attempt } from "../installment-sheet";
import { addGoal } from "./actions";

const kinds: Record<GoalKind, { label: string; total: string; hint: string }> =
  {
    debt: {
      label: "Deuda",
      total: "Cuánto te falta por pagar",
      hint: "Si ya pagaste una parte, escribe solo lo que falta.",
    },
    saving: {
      label: "Ahorro",
      total: "Cuánto quieres ahorrar",
      hint: "",
    },
    purchase: {
      label: "Compra",
      total: "Cuánto cuesta",
      hint: "Cuando lo compres, podrás poner lo que costó de verdad.",
    },
  };

const modes = {
  months: "En cuántos meses",
  amount: "Cuánto por mes",
};
type Mode = keyof typeof modes;

/** Una meta que todavía no existe, mientras se decide. */
export function useGoalDraft(month: Month) {
  const [kind, setKind] = useState<GoalKind>("debt");
  const [total, setTotal] = useState("");
  const [mode, setMode] = useState<Mode>("months");
  const [months, setMonths] = useState("");
  const [perMonth, setPerMonth] = useState("");
  const [first, setFirst] = useState(month);

  const target = parseMoney(total);
  const each = parseMoney(perMonth);
  const canPlan = mode === "months" ? months !== "" : each !== null;
  /** Los abonos, el motivo por el que no se puede, o `null` si falta algo. */
  const plan: Installment[] | string | null =
    target && canPlan
      ? attempt(() =>
          mode === "months"
            ? planInstallments(target, first, Number(months))
            : planByAmount(target, first, each ?? 0),
        )
      : null;

  return {
    month,
    plan,
    kind,
    setKind,
    total,
    setTotal,
    mode,
    setMode,
    months,
    setMonths,
    perMonth,
    setPerMonth,
    first,
    setFirst,
  };
}

export function GoalDraftFields({
  draft,
}: {
  draft: ReturnType<typeof useGoalDraft>;
}) {
  const { kind, mode, plan } = draft;
  return (
    <>
      <Choice
        legend="Qué es"
        name="kind"
        options={{
          debt: kinds.debt.label,
          saving: kinds.saving.label,
          purchase: kinds.purchase.label,
        }}
        value={kind}
        onChange={draft.setKind}
      />
      <TextField label="Nombre" name="name" maxLength={60} required />
      <div>
        <MoneyField
          label={kinds[kind].total}
          name="targetAmount"
          value={draft.total}
          onChange={draft.setTotal}
        />
        {kinds[kind].hint && (
          <p className="mt-1.5 text-sm text-muted">{kinds[kind].hint}</p>
        )}
      </div>
      <Choice
        legend="Cómo lo quieres repartir"
        name="mode"
        options={modes}
        value={mode}
        onChange={draft.setMode}
      />
      {mode === "months" ? (
        <TextField
          label="Meses"
          name="months"
          inputMode="numeric"
          value={draft.months}
          onChange={(event) =>
            draft.setMonths(event.target.value.replace(/\D/g, "").slice(0, 3))
          }
          required
        />
      ) : (
        <MoneyField
          label="Abono por mes"
          name="perMonth"
          value={draft.perMonth}
          onChange={draft.setPerMonth}
        />
      )}
      <MonthField
        label="Primer abono"
        name="firstMonth"
        value={draft.first}
        min={draft.month}
        onChange={draft.setFirst}
      />
      {typeof plan === "string" && (
        <p role="alert" className="text-sm text-danger">
          {plan}
        </p>
      )}
    </>
  );
}

export function NewGoalForm({
  leftovers,
  month,
  onDone,
}: {
  /** Sobrante de cada mes, sin esta meta. */
  leftovers: Record<Month, number>;
  /** El mes actual. */
  month: Month;
  onDone: () => void;
}) {
  const draft = useGoalDraft(month);
  const { plan } = draft;
  return (
    <ActionForm
      action={addGoal}
      onDone={onDone}
      submitLabel="Agregar"
      disabled={typeof plan === "string"}
    >
      <GoalDraftFields draft={draft} />
      {Array.isArray(plan) && <PlanPreview plan={plan} leftovers={leftovers} />}
    </ActionForm>
  );
}

/** El plan y lo que sobraría cada mes, antes de guardar. */
export function PlanPreview({
  plan,
  leftovers,
}: {
  plan: Installment[];
  leftovers: Record<Month, number>;
}) {
  return (
    <div className="rounded-lg bg-surface-hover px-4 py-3 text-sm">
      <p className="font-medium">
        {plan.length === 1 ? "Un abono" : `${plan.length} abonos`}, hasta{" "}
        {formatMonth(plan[plan.length - 1].month)}
      </p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: permite desplazar la lista con el teclado. */}
      <ul tabIndex={0} className="mt-2 max-h-56 overflow-y-auto">
        {plan.map(({ month, plannedAmount }) => {
          const leftover = (leftovers[month] ?? 0) - plannedAmount;
          return (
            <li key={month} className="py-1.5">
              <span className="flex justify-between gap-4">
                <span>{formatMonth(month)}</span>
                <span className="tabular-nums">
                  {formatMoney(plannedAmount)}
                </span>
              </span>
              <span className={leftover < 0 ? "text-danger" : "text-muted"}>
                {leftover < 0 ? "Te faltarían " : "Te sobrarían "}
                {formatMoney(Math.abs(leftover))}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Opciones a la vista, para no abrir una lista. */
function Choice<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="flex gap-1 rounded-lg bg-surface-hover p-1">
        {(Object.keys(options) as T[]).map((option) => (
          <label
            key={option}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-md px-1 text-center text-sm has-checked:bg-surface has-checked:font-semibold has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="sr-only"
            />
            {options[option]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
