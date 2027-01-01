"use client";

import { useState } from "react";
import {
  ActionButton,
  ActionForm,
  DeleteButton,
} from "@/components/action-form";
import { Button } from "@/components/button";
import { MoneyField, TextField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import type { IsoDate } from "@/domain/dates";
import { formatMoney, groupThousands } from "@/domain/money";
import { type Entry, entryKey } from "@/domain/month-view";
import {
  correctPaid,
  correctPendingExpense,
  pay,
  removeExpense,
  skip,
  undoExpense,
} from "./actions";
import type { Undoable } from "./undo-toast";

type Props = {
  entry: Entry;
  today: IsoDate;
  onClose: () => void;
  onDone: (undoable?: Undoable) => void;
};

/** Un gasto del mes: pagarlo, omitirlo, corregirlo o deshacerlo. */
export function EntrySheet({ entry, today, onClose, onDone }: Props) {
  const [correcting, setCorrecting] = useState(false);
  const fields = { month: entry.month, key: entryKey(entry) };
  const isLoose = !entry.goalId && !entry.recurringExpenseId;
  const done = () => onDone();
  const undoable = (text: string): Undoable => ({
    id: Date.now(),
    text,
    undo: undoExpense,
    fields,
  });
  const remove = isLoose && (
    <DeleteButton
      action={removeExpense}
      fields={fields}
      onDone={done}
      label="Borrar este gasto"
    />
  );

  return (
    <Sheet title={entry.name} onClose={onClose}>
      {entry.status === "pending" && !correcting && (
        <>
          <PayForm
            entry={entry}
            today={today}
            onDone={() => onDone(undoable(`Pagaste ${entry.name}`))}
          />
          {entry.recurringExpenseId && (
            <ActionButton
              action={skip}
              fields={fields}
              onDone={() => onDone(undoable(`Omitiste ${entry.name}`))}
              label="Omitir este mes"
            />
          )}
          {!entry.goalId && (
            <Button
              variant="secondary"
              className="mt-3 w-full"
              onClick={() => setCorrecting(true)}
            >
              {isLoose ? "Corregir" : "Cambiar el valor de este mes"}
            </Button>
          )}
        </>
      )}

      {entry.status === "pending" && correcting && (
        <>
          <PendingForm entry={entry} isLoose={isLoose} onDone={done} />
          {remove}
          <Button
            variant="secondary"
            className="mt-3 w-full"
            onClick={() => setCorrecting(false)}
          >
            Volver
          </Button>
        </>
      )}

      {entry.status === "paid" && (
        <>
          {entry.goalId ? (
            <p>Pagaste {formatMoney(entry.actualAmount ?? 0)}.</p>
          ) : (
            <PaidForm entry={entry} isLoose={isLoose} onDone={done} />
          )}
          <ActionButton
            action={undoExpense}
            fields={fields}
            onDone={done}
            label="Deshacer el pago"
          />
          {remove}
        </>
      )}

      {entry.status === "skipped" && (
        <>
          <p className="text-muted">
            Este mes no lo pagas, así que no cuenta en tus gastos.
          </p>
          <ActionButton
            variant="primary"
            action={undoExpense}
            fields={fields}
            onDone={done}
            label="Volver a incluirlo"
          />
        </>
      )}
    </Sheet>
  );
}

function PayForm({
  entry,
  today,
  onDone,
}: {
  entry: Entry;
  today: IsoDate;
  onDone: () => void;
}) {
  const planned = groupThousands(String(entry.plannedAmount));
  const [amount, setAmount] = useState(planned);
  return (
    <ActionForm
      action={pay}
      onDone={onDone}
      submitLabel={`Pagar $ ${amount || "0"}`}
      focusSubmit
    >
      <Target entry={entry} />
      {entry.goalId ? (
        <>
          <input type="hidden" name="amount" value={planned} />
          <p className="text-sm text-muted">
            Es un abono a una meta. Por ahora se paga completo.
          </p>
        </>
      ) : (
        <MoneyField
          label="Cuánto pagaste"
          name="amount"
          value={amount}
          onChange={setAmount}
        />
      )}
      <DateField label="Cuándo" defaultValue={today} />
    </ActionForm>
  );
}

function PendingForm({
  entry,
  isLoose,
  onDone,
}: {
  entry: Entry;
  isLoose: boolean;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(
    groupThousands(String(entry.plannedAmount)),
  );
  return (
    <ActionForm
      action={correctPendingExpense}
      onDone={onDone}
      submitLabel="Guardar"
    >
      <Target entry={entry} />
      {isLoose && <NameField defaultValue={entry.name} />}
      <MoneyField
        label={isLoose ? "Cuánto es" : "Cuánto es este mes"}
        name="amount"
        value={amount}
        onChange={setAmount}
      />
      {isLoose ? (
        <TextField
          label="Vence"
          hint="opcional"
          type="date"
          name="dueOn"
          defaultValue={entry.dueOn ?? ""}
        />
      ) : (
        <p className="text-sm text-muted">
          Los demás meses no cambian. Para cambiarlos, ve a Ajustes.
        </p>
      )}
    </ActionForm>
  );
}

function PaidForm({
  entry,
  isLoose,
  onDone,
}: {
  entry: Entry;
  isLoose: boolean;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(
    groupThousands(String(entry.actualAmount ?? 0)),
  );
  return (
    <ActionForm
      action={correctPaid}
      onDone={onDone}
      submitLabel="Guardar cambios"
      focusSubmit
    >
      <Target entry={entry} />
      {entry.actualAmount !== entry.plannedAmount && (
        <p className="text-sm text-muted">
          Lo planeado era {formatMoney(entry.plannedAmount)}.
        </p>
      )}
      {isLoose && <NameField defaultValue={entry.name} />}
      <MoneyField
        label="Cuánto pagaste"
        name="amount"
        value={amount}
        onChange={setAmount}
      />
      <DateField label="Cuándo" defaultValue={entry.paidOn ?? ""} />
    </ActionForm>
  );
}

function Target({ entry }: { entry: Entry }) {
  return (
    <>
      <input type="hidden" name="month" value={entry.month} />
      <input type="hidden" name="key" value={entryKey(entry)} />
    </>
  );
}

export function NameField({ defaultValue }: { defaultValue?: string }) {
  return (
    <TextField
      label="Nombre"
      name="name"
      defaultValue={defaultValue}
      maxLength={60}
      required
    />
  );
}

export function DateField({
  label,
  defaultValue,
}: {
  label: string;
  defaultValue: IsoDate;
}) {
  return (
    <TextField
      label={label}
      type="date"
      name="on"
      defaultValue={defaultValue}
      min="2000-01-01"
      max="2099-12-31"
      required
    />
  );
}
