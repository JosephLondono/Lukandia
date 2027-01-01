"use client";

import { useState } from "react";
import { ActionForm, DeleteButton } from "@/components/action-form";
import { Button } from "@/components/button";
import { MoneyField, TextField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import { type IsoDate, type Month, monthOf } from "@/domain/dates";
import { formatMoney, groupThousands, parseMoney } from "@/domain/money";
import {
  rateOn,
  type SalaryRate,
  salaryForMonth,
  salaryPeriods,
  withRate,
} from "@/domain/salary";
import { formatDate, formatMonth } from "@/lib/dates-es";
import { changeSalary, fixSalary, removeSalary } from "./actions";

type Rate = SalaryRate & { id: string };
type Props = {
  rates: Rate[];
  /** Meses con el salario ya guardado: no cambian. */
  savedMonths: Month[];
  today: IsoDate;
};

export function SalarySection({ rates, savedMonths, today }: Props) {
  const [open, setOpen] = useState<"change" | Rate | null>(null);
  const close = () => setOpen(null);
  const current = rateOn(rates, today);

  return (
    <section aria-labelledby="salary">
      <h2 id="salary" className="text-lg font-semibold">
        Salario
      </h2>
      {current ? (
        <p className="mt-1">
          <span className="text-3xl font-semibold tracking-tight tabular-nums">
            {formatMoney(current.monthlyAmount)}
          </span>{" "}
          <span className="text-muted">al mes</span>
        </p>
      ) : (
        <p className="mt-1 text-muted">
          {rates.length > 0
            ? "Tu salario todavía no empieza."
            : "Registra cuánto ganas al mes para saber cuánto te sobra."}
        </p>
      )}

      {rates.length > 0 && (
        <ul className="mt-4 divide-y divide-border border-y border-border">
          {rates.toReversed().map((rate) => (
            <li key={rate.id}>
              <button
                type="button"
                onClick={() => setOpen(rate)}
                className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-2 text-left hover:bg-surface-hover"
              >
                <span>
                  Desde el {formatDate(rate.effectiveFrom)}
                  {rate.effectiveFrom > today && (
                    <span className="block text-sm text-accent">
                      Programado
                    </span>
                  )}
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatMoney(rate.monthlyAmount)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button
        className="mt-4 w-full md:w-auto"
        onClick={() => setOpen("change")}
      >
        {rates.length > 0 ? "Cambiar salario" : "Agregar salario"}
      </Button>

      {open === "change" && (
        <Sheet
          title={rates.length > 0 ? "Cambiar salario" : "Agregar salario"}
          onClose={close}
        >
          <ChangeForm
            rates={rates}
            savedMonths={savedMonths}
            today={today}
            onDone={close}
          />
        </Sheet>
      )}
      {open && open !== "change" && (
        <Sheet title="Corregir salario" onClose={close}>
          <FixForm rate={open} onDone={close} />
        </Sheet>
      )}
    </section>
  );
}

function ChangeForm({
  rates,
  savedMonths,
  today,
  onDone,
}: Props & { onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [from, setFrom] = useState(
    rates.length > 0 ? today : `${today.slice(0, 7)}-01`,
  );
  const monthlyAmount = parseMoney(amount);

  return (
    <ActionForm action={changeSalary} onDone={onDone} submitLabel="Guardar">
      <MoneyField
        label="Salario al mes"
        name="monthlyAmount"
        value={amount}
        onChange={setAmount}
      />
      <TextField
        label="Desde qué día"
        type="date"
        name="effectiveFrom"
        value={from}
        onChange={(event) => setFrom(event.target.value)}
        min="2000-01-01"
        max="2099-12-31"
        required
      />
      {monthlyAmount !== null && from && (
        <Preview
          rates={withRate(rates, { monthlyAmount, effectiveFrom: from })}
          month={monthOf(from)}
          saved={savedMonths.includes(monthOf(from))}
        />
      )}
      <p className="text-sm text-muted">
        Los meses anteriores no cambian. Si te quedas sin salario, escribe 0.
      </p>
    </ActionForm>
  );
}

/** Cómo queda el mes del cambio, antes de guardarlo. */
function Preview({
  rates,
  month,
  saved,
}: {
  rates: SalaryRate[];
  month: Month;
  saved: boolean;
}) {
  if (saved) {
    return (
      <p className="rounded-lg bg-surface-hover px-4 py-3 text-sm">
        El salario de {formatMonth(month)} ya está registrado y no cambia. El
        nuevo valor cuenta desde el mes siguiente.
      </p>
    );
  }
  const periods = salaryPeriods(rates, month);
  return (
    <div
      aria-live="polite"
      className="rounded-lg bg-surface-hover px-4 py-3 text-sm"
    >
      <p className="flex justify-between gap-4 font-medium">
        <span>En {formatMonth(month)} recibes</span>
        <span className="tabular-nums">
          {formatMoney(salaryForMonth(rates, month))}
        </span>
      </p>
      {(periods.length > 1 || periods[0]?.days < 30) && (
        <ul className="mt-1 text-muted">
          {periods.map((period, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: la lista no se reordena.
            <li key={index}>
              {period.days} {period.days === 1 ? "día" : "días"} con salario de{" "}
              {formatMoney(period.monthlyAmount)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function FixForm({ rate, onDone }: { rate: Rate; onDone: () => void }) {
  const [amount, setAmount] = useState(
    groupThousands(String(rate.monthlyAmount)),
  );
  return (
    <>
      <ActionForm action={fixSalary} onDone={onDone} submitLabel="Corregir">
        <p className="text-sm text-muted">
          Úsalo si lo escribiste mal. Cambia los meses que aún no has recibido;
          los recibidos quedan igual.
        </p>
        <input type="hidden" name="id" value={rate.id} />
        <MoneyField
          label="Salario al mes"
          name="monthlyAmount"
          value={amount}
          onChange={setAmount}
        />
        <TextField
          label="Desde qué día"
          type="date"
          name="effectiveFrom"
          defaultValue={rate.effectiveFrom}
          min="2000-01-01"
          max="2099-12-31"
          required
        />
      </ActionForm>
      <DeleteButton
        action={removeSalary}
        fields={{ id: rate.id }}
        onDone={onDone}
        label="Borrar este salario"
      />
    </>
  );
}
