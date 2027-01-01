"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ActionButton,
  ActionForm,
  DeleteButton,
} from "@/components/action-form";
import { Button } from "@/components/button";
import { MoneyField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import type { IsoDate } from "@/domain/dates";
import { groupThousands } from "@/domain/money";
import { type Income, incomeKey } from "@/domain/month-view";
import {
  correctIncome,
  correctPendingIncome,
  receive,
  removeIncome,
  undoReceived,
} from "./actions";
import { DateField, NameField } from "./entry-sheet";
import type { Undoable } from "./undo-toast";

/** Un ingreso del mes: recibirlo, corregirlo o deshacerlo. */
export function IncomeSheet({
  income,
  today,
  onClose,
  onDone,
}: {
  income: Income;
  today: IsoDate;
  onClose: () => void;
  onDone: (undoable?: Undoable) => void;
}) {
  const [correcting, setCorrecting] = useState(false);
  const fields = { month: income.month, key: incomeKey(income) };
  const isExtra = income.kind === "extra";
  const isReceived = income.status === "received";
  const done = () => onDone();
  const remove = isExtra && (
    <DeleteButton
      action={removeIncome}
      fields={fields}
      onDone={done}
      label="Borrar este ingreso"
    />
  );

  if (isReceived) {
    return (
      <Sheet title={income.name} onClose={onClose}>
        <IncomeForm
          income={income}
          action={correctIncome}
          withName={isExtra}
          date={income.receivedOn}
          submitLabel={() => "Guardar cambios"}
          onDone={done}
        />
        <ActionButton
          action={undoReceived}
          fields={fields}
          onDone={done}
          label="Deshacer: aún no lo recibo"
        />
        {remove}
      </Sheet>
    );
  }
  if (correcting) {
    return (
      <Sheet title={income.name} onClose={onClose}>
        <IncomeForm
          income={income}
          action={correctPendingIncome}
          withName
          date={null}
          submitLabel={() => "Guardar"}
          onDone={done}
        />
        {remove}
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => setCorrecting(false)}
        >
          Volver
        </Button>
      </Sheet>
    );
  }
  return (
    <Sheet title={income.name} onClose={onClose}>
      <IncomeForm
        income={income}
        action={receive}
        withName={false}
        date={today}
        submitLabel={(amount) => `Recibir $ ${amount || "0"}`}
        onDone={() =>
          onDone({
            id: Date.now(),
            text: `Recibiste ${income.name}`,
            undo: undoReceived,
            fields,
          })
        }
      />
      {isExtra ? (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => setCorrecting(true)}
        >
          Corregir
        </Button>
      ) : (
        <p className="mt-4 text-sm text-muted">
          Para cambiar tu salario, ve a{" "}
          <Link
            href="/ajustes"
            className="text-foreground underline underline-offset-4"
          >
            Ajustes
          </Link>
          .
        </p>
      )}
    </Sheet>
  );
}

function IncomeForm({
  income,
  action,
  withName,
  date,
  submitLabel,
  onDone,
}: {
  income: Income;
  action: (data: FormData) => Promise<string | null>;
  withName: boolean;
  /** Cuándo se recibió, o `null` para no preguntarlo. */
  date: IsoDate | null;
  submitLabel: (amount: string) => string;
  onDone: () => void;
}) {
  const [amount, setAmount] = useState(
    groupThousands(String(income.actualAmount ?? income.plannedAmount)),
  );
  return (
    <ActionForm
      action={action}
      onDone={onDone}
      submitLabel={submitLabel(amount)}
      focusSubmit
    >
      <input type="hidden" name="month" value={income.month} />
      <input type="hidden" name="key" value={incomeKey(income)} />
      {withName && <NameField defaultValue={income.name} />}
      <MoneyField
        label={date === null ? "Cuánto esperas" : "Cuánto recibiste"}
        name="amount"
        value={amount}
        onChange={setAmount}
      />
      {date !== null && <DateField label="Cuándo" defaultValue={date} />}
    </ActionForm>
  );
}
