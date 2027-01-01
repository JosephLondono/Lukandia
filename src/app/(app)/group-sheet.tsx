"use client";

import { useState } from "react";
import { ActionForm } from "@/components/action-form";
import { MoneyField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import type { IsoDate } from "@/domain/dates";
import { formatMoney, groupThousands, parseMoney, sum } from "@/domain/money";
import type { Line } from "@/domain/month-overview";
import { entryKey } from "@/domain/month-view";
import { payGroup, undoGroup } from "./actions";
import { DateField } from "./entry-sheet";
import type { Undoable } from "./undo-toast";

/** Paga varios gastos de un grupo a la vez. Empiezan todos marcados. */
export function GroupSheet({
  line,
  today,
  onClose,
  onDone,
}: {
  line: Line;
  today: IsoDate;
  onClose: () => void;
  onDone: (undoable?: Undoable) => void;
}) {
  const [rows, setRows] = useState(() =>
    line.entries.map((entry) => ({
      key: entryKey(entry),
      name: entry.name,
      amount: groupThousands(String(entry.plannedAmount)),
      isChosen: true,
    })),
  );
  const month = line.entries[0].month;
  const chosen = rows.filter((row) => row.isChosen);
  const total = sum(chosen.map((row) => parseMoney(row.amount) ?? 0));
  const isComplete = chosen.every((row) => parseMoney(row.amount) !== null);

  function change(key: string, changes: Partial<(typeof rows)[number]>) {
    setRows(rows.map((r) => (r.key === key ? { ...r, ...changes } : r)));
  }

  return (
    <Sheet title={`Pagar ${line.group}`} onClose={onClose}>
      <ActionForm
        action={payGroup}
        onDone={() =>
          onDone({
            id: Date.now(),
            text:
              chosen.length === 1
                ? `Pagaste ${chosen[0].name}`
                : `Pagaste ${chosen.length} gastos de ${line.group}`,
            undo: undoGroup,
            fields: {
              month,
              keys: JSON.stringify(chosen.map((row) => row.key)),
            },
          })
        }
        submitLabel={`Pagar ${formatMoney(total)}`}
        disabled={chosen.length === 0 || !isComplete}
        focusSubmit
      >
        <input type="hidden" name="month" value={month} />
        <input
          type="hidden"
          name="payments"
          value={JSON.stringify(
            chosen.map(({ key, amount }) => ({
              key,
              amount: parseMoney(amount) ?? 0,
            })),
          )}
        />
        <ul className="flex flex-col gap-3">
          {rows.map((row) => (
            <li key={row.key} className="grid grid-cols-2 items-center gap-3">
              <label className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={row.isChosen}
                  onChange={(event) =>
                    change(row.key, { isChosen: event.target.checked })
                  }
                  className="size-5 shrink-0 accent-accent"
                />
                <span className="min-w-0 break-words">{row.name}</span>
              </label>
              {row.isChosen ? (
                <MoneyField
                  label={`Cuánto pagaste de ${row.name}`}
                  value={row.amount}
                  onChange={(amount) => change(row.key, { amount })}
                  compact
                />
              ) : (
                <span className="text-sm text-muted">Queda pendiente</span>
              )}
            </li>
          ))}
        </ul>
        <DateField label="Cuándo" defaultValue={today} />
      </ActionForm>
    </Sheet>
  );
}
