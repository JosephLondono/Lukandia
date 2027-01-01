"use client";

import { type ReactNode, useState } from "react";
import { ActionForm, DeleteButton } from "@/components/action-form";
import { Button } from "@/components/button";
import { MoneyField, MonthField, TextField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { type Month, monthOf } from "@/domain/dates";
import { formatMoney, groupThousands, parseMoney } from "@/domain/money";
import type { Recurring } from "@/domain/month-view";
import { recurringAmountForMonth } from "@/domain/recurring";
import { formatMonth } from "@/lib/dates-es";
import {
  addExpense,
  endExpense,
  fixExpense,
  removeExpense,
  removeExpenseAmount,
  setExpenseAmount,
} from "./actions";

type Amount = { id: string; amount: number; effectiveFrom: string };
export type Expense = Omit<Recurring, "amounts"> & { amounts: Amount[] };

type View = "menu" | "change" | "end" | "fix" | Amount;
type FormProps = { expense: Expense; month: Month; onDone: () => void };

/** Un gasto fijo: su historial y lo que se puede hacer con él. */
export function ExpenseSheet({
  expense,
  month,
  onClose,
}: {
  expense: Expense;
  month: Month;
  onClose: () => void;
}) {
  const [view, setView] = useState<View>("menu");
  const form = { expense, month, onDone: onClose };

  return (
    <Sheet title={titleOf(view, expense)} onClose={onClose}>
      {view === "menu" && <Menu expense={expense} onSelect={setView} />}
      {view === "change" && <ChangeForm {...form} />}
      {view === "end" && <EndForm {...form} />}
      {view === "fix" && <FixForm {...form} />}
      {typeof view === "object" && <FixAmountForm {...form} value={view} />}
      {view !== "menu" && (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => setView("menu")}
        >
          Volver
        </Button>
      )}
    </Sheet>
  );
}

function titleOf(view: View, { name }: Expense): string {
  if (view === "menu") return name;
  if (view === "change") return `Cambiar valor de ${name}`;
  if (view === "end") return `Terminar ${name}`;
  return `Corregir ${name}`;
}

function Menu({
  expense,
  onSelect,
}: {
  expense: Expense;
  onSelect: (view: View) => void;
}) {
  return (
    <>
      <p className="text-sm text-muted">
        Desde {formatMonth(expense.startsOn)}
        {expense.endsOn && ` hasta ${formatMonth(expense.endsOn)}`}
        {expense.groupName && ` · ${expense.groupName}`}
      </p>
      <ul className="mt-4 divide-y divide-border border-y border-border">
        {expense.amounts.toReversed().map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-4 text-left hover:bg-surface-hover"
            >
              <span>Desde {formatMonth(item.effectiveFrom)}</span>
              <span className="tabular-nums">{formatMoney(item.amount)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted">Toca un valor para corregirlo.</p>
      <div className="mt-5 grid gap-3">
        <Button onClick={() => onSelect("change")}>Cambiar valor</Button>
        <Button variant="secondary" onClick={() => onSelect("fix")}>
          Corregir datos
        </Button>
        {!expense.endsOn && (
          <Button variant="secondary" onClick={() => onSelect("end")}>
            Terminar
          </Button>
        )}
      </div>
    </>
  );
}

function ChangeForm({ expense, month, onDone }: FormProps) {
  const start = monthOf(expense.startsOn);
  const [amount, setAmount] = useState("");
  const [from, setFrom] = useState(month < start ? start : month);
  const before = recurringAmountForMonth(expense, from);
  const after = parseMoney(amount);

  return (
    <ActionForm action={setExpenseAmount} onDone={onDone} submitLabel="Guardar">
      <input type="hidden" name="id" value={expense.id} />
      <MoneyField
        label="Valor nuevo"
        name="amount"
        value={amount}
        onChange={setAmount}
      />
      <MonthField
        label="Desde qué mes"
        name="effectiveFrom"
        value={from}
        min={start}
        onChange={setFrom}
      />
      <Note>
        {before !== null && after !== null && (
          <span className="mb-1 block font-medium text-foreground tabular-nums">
            De {formatMoney(before)} a {formatMoney(after)}
          </span>
        )}
        Los meses anteriores y los que ya pagaste no cambian.
      </Note>
    </ActionForm>
  );
}

function EndForm({ expense, month, onDone }: FormProps) {
  const start = monthOf(expense.startsOn);
  const [last, setLast] = useState(month < start ? start : month);
  return (
    <ActionForm action={endExpense} onDone={onDone} submitLabel="Terminar">
      <input type="hidden" name="id" value={expense.id} />
      <MonthField
        label="Último mes que lo pagas"
        name="lastMonth"
        value={last}
        min={start}
        onChange={setLast}
      />
      <Note>
        Deja de aparecer después de {formatMonth(last)}. Los meses anteriores se
        conservan.
      </Note>
    </ActionForm>
  );
}

function FixForm({ expense, month, onDone }: FormProps) {
  return (
    <>
      <ActionForm action={fixExpense} onDone={onDone} submitLabel="Corregir">
        <input type="hidden" name="id" value={expense.id} />
        <DetailsFields expense={expense} month={month} />
      </ActionForm>
      <DeleteButton
        action={removeExpense}
        fields={{ id: expense.id }}
        onDone={onDone}
        label="Borrar este gasto"
      />
    </>
  );
}

function FixAmountForm({
  expense,
  value,
  onDone,
}: FormProps & { value: Amount }) {
  const [amount, setAmount] = useState(groupThousands(String(value.amount)));
  const isFirst = value.id === expense.amounts[0].id;
  return (
    <>
      <ActionForm
        action={setExpenseAmount}
        onDone={onDone}
        submitLabel="Corregir"
      >
        <input type="hidden" name="id" value={expense.id} />
        <input type="hidden" name="effectiveFrom" value={value.effectiveFrom} />
        <MoneyField
          label={`Valor desde ${formatMonth(value.effectiveFrom)}`}
          name="amount"
          value={amount}
          onChange={setAmount}
        />
        <Note>
          Úsalo si lo escribiste mal. Cambia los meses pendientes de ese
          período; los pagados quedan igual.
        </Note>
      </ActionForm>
      {!isFirst && (
        <DeleteButton
          action={removeExpenseAmount}
          fields={{ id: expense.id, effectiveFrom: value.effectiveFrom }}
          onDone={onDone}
          label="Quitar este cambio de valor"
        />
      )}
    </>
  );
}

export function NewExpenseForm({
  month,
  onDone,
}: {
  month: Month;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState("");
  return (
    <ActionForm action={addExpense} onDone={onDone} submitLabel="Agregar">
      <DetailsFields month={month}>
        <MoneyField
          label="Valor al mes"
          name="amount"
          value={amount}
          onChange={setAmount}
        />
      </DetailsFields>
    </ActionForm>
  );
}

function DetailsFields({
  expense,
  month,
  children,
}: {
  expense?: Expense;
  month: Month;
  /** Va después del nombre. */
  children?: ReactNode;
}) {
  const [start, setStart] = useState(
    expense ? monthOf(expense.startsOn) : month,
  );
  const [end, setEnd] = useState<Month | null>(
    expense?.endsOn ? monthOf(expense.endsOn) : null,
  );
  return (
    <>
      <TextField
        label="Nombre"
        name="name"
        defaultValue={expense?.name}
        maxLength={60}
        required
      />
      {children}
      <TextField
        label="Grupo"
        hint="opcional, para sumar varios juntos"
        name="groupName"
        defaultValue={expense?.groupName ?? ""}
        maxLength={40}
        list="group-names"
      />
      <MonthField
        label="Primer mes"
        name="startsOn"
        value={start}
        onChange={(value) => {
          setStart(value);
          if (end && end < value) setEnd(value);
        }}
      />
      <label className="flex min-h-12 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          checked={end !== null}
          onChange={(event) => setEnd(event.target.checked ? start : null)}
          className="size-5 accent-accent"
        />
        Tiene un último mes
      </label>
      {end && (
        <MonthField
          label="Último mes"
          name="endsOn"
          value={end}
          min={start}
          onChange={setEnd}
        />
      )}
    </>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg bg-surface-hover px-4 py-3 text-sm text-muted">
      {children}
    </p>
  );
}
