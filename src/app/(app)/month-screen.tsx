"use client";

import { type ReactNode, useState } from "react";
import { Link } from "@/components/app-context";
import { Button } from "@/components/button";
import type { Goal } from "@/data/goals";
import { amountOf } from "@/domain/balance";
import { type IsoDate, monthOf } from "@/domain/dates";
import { formatMoney } from "@/domain/money";
import {
  isLate,
  type Line,
  type MonthOverview,
  toLines,
} from "@/domain/month-overview";
import {
  type Entry,
  entryKey,
  type Income,
  incomeKey,
  type MonthView,
  type Recurring,
} from "@/domain/month-view";
import type { PlanItem } from "@/domain/plan-table";
import { formatMonth, formatShortDate } from "@/lib/dates-es";
import { AddSheet } from "./add-sheet";
import { GroupSheet } from "./group-sheet";
import { ItemSheet } from "./item-sheet";
import { monthHref } from "./month-url";
import { type Undoable, UndoToast } from "./undo-toast";

/** La hoja abierta. En un grupo, `key` es su nombre. */
type Open = { type: "add" | "entry" | "income" | "group"; key: string };

export function MonthScreen({
  overview,
  recurring,
  goals,
  today,
}: {
  overview: MonthOverview;
  recurring: readonly Recurring[];
  goals: Goal[];
  today: IsoDate;
}) {
  const { view } = overview;
  const [open, setOpen] = useState<Open | null>(null);
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  const close = () => setOpen(null);
  const finish = (done?: Undoable) => {
    close();
    setUndoable(done ?? null);
  };

  const linesOf = (status: Entry["status"]) =>
    toLines(
      view.entries.filter((entry) => entry.status === status),
      recurring,
    );
  const expected = view.incomes.filter((item) => item.status === "pending");
  const received = view.incomes.filter((item) => item.status === "received");
  const [pending, paid, skipped] = [
    linesOf("pending"),
    linesOf("paid"),
    linesOf("skipped"),
  ];
  const isEmpty = view.incomes.length + view.entries.length === 0;

  const entryList = (lines: Line[], onPayGroup?: (group: string) => void) => (
    <EntryLines
      lines={lines}
      today={today}
      onOpen={(key) => setOpen({ type: "entry", key })}
      onPayGroup={onPayGroup}
    />
  );
  const incomeRows = (incomes: Income[]) =>
    incomes.map((income) => (
      <Row
        key={incomeKey(income)}
        name={income.name}
        detail={
          income.receivedOn &&
          `Recibido el ${formatShortDate(income.receivedOn)}`
        }
        amount={`+ ${formatMoney(amountOf(income))}`}
        onClick={() => setOpen({ type: "income", key: incomeKey(income) })}
      />
    ));

  const opened = open && findItem(view, open);
  const openGroup =
    open?.type === "group" && pending.find((line) => line.group === open.key);

  return (
    <>
      <Summary overview={overview} today={today} />

      {overview.overdue.length > 0 && <Overdue months={overview.overdue} />}

      {isEmpty && (
        <p className="mt-8 text-muted">
          No hay nada en este mes. Registra tu{" "}
          <Link
            href="/ajustes"
            className="text-foreground underline underline-offset-4"
          >
            salario y gastos fijos
          </Link>{" "}
          para que aparezcan solos, o agrega un gasto.
        </p>
      )}

      <Section title="Por recibir" show={expected.length > 0}>
        <List>{incomeRows(expected)}</List>
      </Section>
      <Section title="Por pagar" show={pending.length > 0}>
        {entryList(pending, (key) => setOpen({ type: "group", key }))}
      </Section>
      <Section
        title="Listo"
        show={received.length + paid.length > 0}
        className="text-muted"
      >
        {received.length > 0 && <List>{incomeRows(received)}</List>}
        {paid.length > 0 && (
          <div className={received.length > 0 ? "-mt-px" : ""}>
            {entryList(paid)}
          </div>
        )}
      </Section>
      <Section
        title="Omitidos este mes"
        show={skipped.length > 0}
        className="text-muted"
      >
        {entryList(skipped)}
      </Section>

      <Button
        onClick={() => setOpen({ type: "add", key: "" })}
        className="fixed right-5 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-10 flex size-14 items-center justify-center gap-2 rounded-full! shadow-lg md:static md:mt-8 md:size-auto md:rounded-lg! md:shadow-none"
      >
        <span aria-hidden="true" className="text-2xl leading-none">
          +
        </span>
        <span className="sr-only md:not-sr-only">Agregar</span>
      </Button>

      {/* En el celular, el botón flotante no debe tapar la última línea. */}
      <div className="h-14 md:hidden" />

      {open?.type === "add" && (
        <AddSheet
          month={view.month}
          today={today}
          onClose={close}
          onDone={finish}
        />
      )}
      {openGroup && (
        <GroupSheet
          line={openGroup}
          today={today}
          onClose={close}
          onDone={finish}
        />
      )}
      {opened && (
        <ItemSheet
          item={opened}
          goals={goals}
          today={today}
          onClose={close}
          onDone={finish}
        />
      )}
      {undoable && !open && (
        <UndoToast
          key={undoable.id}
          undoable={undoable}
          onClose={() => setUndoable(null)}
        />
      )}
    </>
  );
}

function findItem(view: MonthView, { type, key }: Open): PlanItem | null {
  if (type === "entry") {
    const entry = view.entries.find((item) => entryKey(item) === key);
    return entry ? { type, entry } : null;
  }
  if (type === "income") {
    const income = view.incomes.find((item) => incomeKey(item) === key);
    return income ? { type, income } : null;
  }
  return null;
}

function Summary({
  overview: { view, accumulated },
  today,
}: {
  overview: MonthOverview;
  today: IsoDate;
}) {
  const short = view.leftover < 0;
  const current = monthOf(today);
  return (
    <section aria-label="Resumen del mes">
      <p className="text-muted">{short ? "Te falta" : "Te sobra"}</p>
      <p
        className={`text-4xl font-semibold tracking-tight tabular-nums ${short ? "text-danger" : ""}`}
      >
        {formatMoney(view.leftover)}
      </p>
      <p className="mt-1 text-sm text-muted">
        {view.month < current
          ? "Lo que entró menos lo que salió."
          : "Si recibes y pagas todo lo del mes."}
      </p>
      <dl className="mt-5 divide-y divide-border border-y border-border">
        <Figure label="Ingresos" amount={view.income} />
        <Figure label="Gastos" amount={view.expenses} />
        {view.month <= current && (
          <Figure
            label={
              view.month === current
                ? "Disponible hoy"
                : "Recibido menos pagado"
            }
            amount={view.available}
          />
        )}
        {accumulated && (
          <Figure
            label={`Acumulado desde ${formatMonth(accumulated.since)}`}
            amount={accumulated.amount}
          />
        )}
      </dl>
    </section>
  );
}

function Figure({ label, amount }: { label: string; amount: number }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 py-1">
      <dt className="text-muted">{label}</dt>
      <dd
        className={`shrink-0 tabular-nums ${amount < 0 ? "text-danger" : ""}`}
      >
        {formatMoney(amount)}
      </dd>
    </div>
  );
}

function Overdue({ months }: { months: MonthOverview["overdue"] }) {
  return (
    <section
      aria-labelledby="overdue"
      className="mt-6 rounded-lg border border-danger/40 bg-danger/10 px-4 pt-3 pb-1"
    >
      <h2 id="overdue" className="font-medium">
        Quedaron gastos sin pagar
      </h2>
      <ul>
        {months.map(({ month, count }) => (
          <li key={month}>
            <Link
              href={monthHref(month)}
              className="inline-flex min-h-11 items-center underline underline-offset-4"
            >
              {count} en {formatMonth(month)}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Section({
  title,
  show,
  className = "",
  children,
}: {
  title: string;
  show: boolean;
  className?: string;
  children: ReactNode;
}) {
  if (!show) return null;
  return (
    <section className={`mt-8 ${className}`}>
      <h2 className="mb-2 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function List({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-border border-y border-border">
      {children}
    </ul>
  );
}

/** Los grupos son una sola línea, que se abre para ver sus gastos. */
function EntryLines({
  lines,
  today,
  onOpen,
  onPayGroup,
}: {
  lines: Line[];
  today: IsoDate;
  onOpen: (key: string) => void;
  /** Solo si los grupos de esta lista se pueden pagar. */
  onPayGroup?: (group: string) => void;
}) {
  const row = (entry: Entry) => (
    <Row
      key={entryKey(entry)}
      name={entry.name}
      detail={detailOf(entry)}
      late={isLate(entry, today)}
      amount={formatMoney(amountOf(entry))}
      onClick={() => onOpen(entryKey(entry))}
    />
  );
  return (
    <List>
      {lines.map((line) =>
        line.group === null ? (
          row(line.entries[0])
        ) : (
          <li key={line.group} className="relative">
            <details className="group">
              <summary
                className={`flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 py-2 hover:bg-surface-hover [&::-webkit-details-marker]:hidden ${onPayGroup ? "pr-20" : ""}`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <svg
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                    className="size-4 shrink-0 fill-none stroke-current stroke-2 transition-transform group-open:rotate-90 motion-reduce:transition-none"
                  >
                    <path d="M9 5l7 7-7 7" />
                  </svg>
                  <span className="min-w-0 break-words">
                    {line.group}
                    <span className="block text-sm text-muted">
                      {line.entries.length} gastos
                      {line.entries.some((entry) => isLate(entry, today)) && (
                        <span className="text-danger"> · Atrasado</span>
                      )}
                    </span>
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">
                  {formatMoney(line.total)}
                </span>
              </summary>
              <ul className="divide-y divide-border border-t border-border pl-6">
                {line.entries.map(row)}
              </ul>
            </details>
            {onPayGroup && (
              // Fuera del resumen, para que pagar no abra ni cierre el grupo.
              <button
                type="button"
                onClick={() => onPayGroup(line.group ?? "")}
                aria-label={`Pagar ${line.group}`}
                className="absolute top-1.5 right-0 h-11 cursor-pointer rounded-lg border border-border bg-surface px-3 text-sm font-medium text-accent hover:bg-surface-hover"
              >
                Pagar
              </button>
            )}
          </li>
        ),
      )}
    </List>
  );
}

function Row({
  name,
  detail,
  late = false,
  amount,
  onClick,
}: {
  name: string;
  detail: string | null;
  late?: boolean;
  amount: string;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-2 text-left hover:bg-surface-hover"
      >
        <span className="min-w-0 break-words">
          {name}
          {(detail || late) && (
            <span className="block text-sm text-muted">
              {late && <span className="text-danger">Atrasado</span>}
              {late && detail && " · "}
              {detail}
            </span>
          )}
        </span>
        <span className="shrink-0 tabular-nums">{amount}</span>
      </button>
    </li>
  );
}

function detailOf(entry: Entry): string | null {
  if (entry.status === "paid" && entry.paidOn) {
    return `Pagado el ${formatShortDate(entry.paidOn)}`;
  }
  return entry.dueOn && `Vence el ${formatShortDate(entry.dueOn)}`;
}
