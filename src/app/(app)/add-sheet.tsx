"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { MoneyField, TextField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { type IsoDate, type Month, monthOf } from "@/domain/dates";
import { formatMonth } from "@/lib/dates-es";
import { NameField } from "./entry-sheet";

const kinds = {
  expense: { label: "Gasto", command: "addExpense", done: "Ya lo pagué" },
  income: {
    label: "Ingreso extra",
    command: "addIncome",
    done: "Ya lo recibí",
  },
} as const;
type Kind = keyof typeof kinds;

/** Un gasto suelto o un ingreso extra. Solo piden nombre y monto. */
export function AddSheet({
  month,
  today,
  onClose,
  onDone,
}: {
  month: Month;
  today: IsoDate;
  onClose: () => void;
  onDone: () => void;
}) {
  const [kind, setKind] = useState<Kind>("expense");
  const [amount, setAmount] = useState("");
  // En un mes futuro, lo normal es que todavía no haya pasado.
  const [isDone, setIsDone] = useState(month <= monthOf(today));
  const { command, done } = kinds[kind];

  return (
    <Sheet title={`Agregar en ${formatMonth(month)}`} onClose={onClose}>
      <ActionForm
        command={command}
        onDone={() => onDone()}
        submitLabel="Agregar"
      >
        <input type="hidden" name="month" value={month} />
        <NameField />
        <MoneyField
          label="Monto"
          name="amount"
          value={amount}
          onChange={setAmount}
        />
        <fieldset className="grid grid-cols-2 gap-1 rounded-lg bg-surface-hover p-1">
          <legend className="sr-only">Qué vas a agregar</legend>
          {(Object.keys(kinds) as Kind[]).map((option) => (
            <label
              key={option}
              className="flex h-11 cursor-pointer items-center justify-center rounded-md text-sm has-checked:bg-surface has-checked:font-semibold has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-accent"
            >
              <input
                type="radio"
                name="kind"
                checked={kind === option}
                onChange={() => setKind(option)}
                className="sr-only"
              />
              {kinds[option].label}
            </label>
          ))}
        </fieldset>
        <label className="flex min-h-12 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={isDone}
            onChange={(event) => setIsDone(event.target.checked)}
            className="size-5 accent-accent"
          />
          {done}
        </label>
        {isDone && <input type="hidden" name="on" value={today} />}
        {!isDone && kind === "expense" && (
          <TextField label="Vence" hint="opcional" type="date" name="dueOn" />
        )}
      </ActionForm>
    </Sheet>
  );
}
