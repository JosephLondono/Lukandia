"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { Sheet } from "@/components/sheet";
import { type IsoDate, type Month, monthOf } from "@/domain/dates";
import { uniqueGroups } from "@/domain/groups";
import { formatMoney } from "@/domain/money";
import { summarizeRecurring } from "@/domain/recurring-summary";
import { formatMonth } from "@/lib/dates-es";
import { type Expense, ExpenseSheet, NewExpenseForm } from "./expense-sheet";

export function ExpensesSection({
  recurring,
  today,
}: {
  recurring: Expense[];
  today: IsoDate;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const month = monthOf(today);
  const { total, groups, upcoming, ended } = summarizeRecurring(
    recurring,
    month,
  );
  const opened = recurring.find((expense) => expense.id === openId);
  const groupNames = uniqueGroups(
    recurring.flatMap((expense) => expense.groupName ?? []),
  );

  return (
    <section aria-labelledby="expenses">
      <h2 id="expenses" className="text-lg font-semibold">
        Gastos fijos
      </h2>
      {recurring.length > 0 ? (
        <p className="mt-1">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">
            {formatMoney(total)}
          </span>{" "}
          <span className="text-muted">en {formatMonth(month)}</span>
        </p>
      ) : (
        <p className="mt-1 text-muted">
          Agrega lo que pagas todos los meses: arriendo, internet,
          suscripciones.
        </p>
      )}

      {groups.map((group) => (
        <div key={group.name ?? ""} className="mt-5">
          {(group.name || groups.length > 1) && (
            <h3 className="flex justify-between gap-4 pb-2 text-sm text-muted">
              <span>{group.name ?? "Sin grupo"}</span>
              <span className="tabular-nums">{formatMoney(group.total)}</span>
            </h3>
          )}
          <ExpenseList
            items={group.items.map(({ expense, amount }) => ({
              expense,
              detail: lastMonthOf(expense),
              amount,
            }))}
            onOpen={setOpenId}
          />
        </div>
      ))}

      <OtherExpenses
        title="Empiezan después"
        items={upcoming.map((expense) => ({
          expense,
          detail: `Desde ${formatMonth(expense.startsOn)}`,
        }))}
        onOpen={setOpenId}
      />
      <OtherExpenses
        title="Terminados"
        items={ended.map((expense) => ({
          expense,
          detail: lastMonthOf(expense),
        }))}
        onOpen={setOpenId}
      />

      <Button className="mt-5 w-full md:w-auto" onClick={() => setAdding(true)}>
        Agregar gasto fijo
      </Button>

      <datalist id="group-names">
        {groupNames.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      {adding && (
        <Sheet title="Agregar gasto fijo" onClose={() => setAdding(false)}>
          <NewExpenseForm month={month} onDone={() => setAdding(false)} />
        </Sheet>
      )}
      {opened && (
        <ExpenseSheet
          key={opened.id}
          expense={opened}
          month={month}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  );
}

type Item = { expense: Expense; detail: string | null; amount?: number };

function ExpenseList({
  items,
  onOpen,
}: {
  items: Item[];
  onOpen: (id: string) => void;
}) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {items.map(({ expense, detail, amount }) => (
        <li key={expense.id}>
          <button
            type="button"
            onClick={() => onOpen(expense.id)}
            className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-2 text-left hover:bg-surface-hover"
          >
            <span className="min-w-0 break-words">
              {expense.name}
              {detail && (
                <span className="block text-sm text-muted">{detail}</span>
              )}
            </span>
            {amount !== undefined && (
              <span className="shrink-0 tabular-nums">
                {formatMoney(amount)}
              </span>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}

function OtherExpenses({
  title,
  items,
  onOpen,
}: {
  title: string;
  items: Item[];
  onOpen: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <details className="mt-5">
      <summary className="flex h-12 cursor-pointer items-center text-sm text-muted">
        {title} ({items.length})
      </summary>
      <ExpenseList items={items} onOpen={onOpen} />
    </details>
  );
}

function lastMonthOf({ endsOn }: { endsOn: Month | null }): string | null {
  return endsOn && `Hasta ${formatMonth(endsOn)}`;
}
