"use client";

import { ActionButton, ActionForm } from "@/components/action-form";
import { Sheet } from "@/components/sheet";
import type { Goal } from "@/data/goals";
import type { IsoDate, Month } from "@/domain/dates";
import { changeInstallment as planChange } from "@/domain/goals";
import { formatMoney, type Money } from "@/domain/money";
import { entryKey, incomeKey, type Recurring } from "@/domain/month-view";
import type { PlanItem } from "@/domain/plan-table";
import type { SalaryRate } from "@/domain/salary";
import { formatDate, formatMonth } from "@/lib/dates-es";
import { correctPendingExpense } from "../actions";
import { RearrangeFields } from "../installment-sheet";
import {
  changeExpenseFrom,
  changeInstallment,
  changeSalaryFrom,
  changeSalaryOnce,
} from "./actions";

/** Lo que hay que decidir antes de guardar un valor cambiado en la tabla. */
export function ChangeSheet({
  item,
  amount,
  goals,
  recurring,
  salaryRates,
  today,
  onClose,
}: {
  item: PlanItem;
  amount: Money;
  goals: readonly Goal[];
  recurring: readonly Recurring[];
  salaryRates: readonly SalaryRate[];
  today: IsoDate;
  onClose: () => void;
}) {
  const record = item.type === "income" ? item.income : item.entry;
  const title = `${record.name}, ${formatMonth(record.month)}`;
  const summary = (
    <p className="mb-4 tabular-nums">
      De {formatMoney(record.plannedAmount)} a{" "}
      <strong>{formatMoney(amount)}</strong>
    </p>
  );

  if (item.type === "entry" && item.entry.goalId) {
    const { entry } = item;
    const goal = goals.find(({ id }) => id === entry.goalId);
    if (!goal) return null;
    return (
      <Sheet title={title} onClose={onClose}>
        {summary}
        <ActionForm
          action={changeInstallment}
          onDone={onClose}
          submitLabel="Guardar"
          focusSubmit
        >
          <input type="hidden" name="goalId" value={goal.id} />
          <input type="hidden" name="id" value={entry.id ?? ""} />
          <input type="hidden" name="amount" value={amount} />
          <RearrangeFields
            entry={entry}
            goal={goal}
            today={today}
            amount={amount}
            rearrange={planChange}
          />
        </ActionForm>
      </Sheet>
    );
  }

  const isSalary = item.type === "income";
  const changes = isSalary
    ? salaryRates
    : (recurring.find(({ id }) => id === item.entry.recurringExpenseId)
        ?.amounts ?? []);
  const next = nextChange(changes, record.month);
  const fields = {
    month: record.month,
    key: isSalary ? incomeKey(item.income) : entryKey(item.entry),
    amount: String(amount),
  };
  return (
    <Sheet title={title} onClose={onClose}>
      {summary}
      <ActionButton
        variant="primary"
        action={isSalary ? changeSalaryOnce : correctPendingExpense}
        fields={fields}
        onDone={onClose}
        label={`Solo en ${formatMonth(record.month)}`}
        focused
      />
      <ActionButton
        action={isSalary ? changeSalaryFrom : changeExpenseFrom}
        fields={fields}
        onDone={onClose}
        label={`Desde ${formatMonth(record.month)} en adelante`}
      />
      {next && (
        <p className="mt-3 text-sm text-muted">
          “En adelante” vale hasta el {formatDate(next)}, cuando ya tenías otro
          cambio registrado.
        </p>
      )}
    </Sheet>
  );
}

function nextChange(
  changes: readonly { effectiveFrom: IsoDate }[],
  month: Month,
): IsoDate | null {
  const dates = changes.map((change) => change.effectiveFrom);
  return dates.filter((date) => date > month).sort()[0] ?? null;
}
