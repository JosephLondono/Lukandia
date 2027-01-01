"use client";

import { type ReactNode, useState } from "react";
import {
  ActionButton,
  ActionForm,
  DeleteButton,
} from "@/components/action-form";
import { Link } from "@/components/app-context";
import { Button } from "@/components/button";
import { MoneyField } from "@/components/fields";
import { Sheet } from "@/components/sheet";
import type { Goal } from "@/data/goals";
import type { IsoDate } from "@/domain/dates";
import { goalProgress, lastPendingMonth } from "@/domain/goals";
import { formatMoney, groupThousands, parseMoney } from "@/domain/money";
import { isLate } from "@/domain/month-overview";
import type { Entry } from "@/domain/month-view";
import { formatDate, formatMonth } from "@/lib/dates-es";
import { DateField } from "../../entry-sheet";
import { InstallmentSheet } from "../../installment-sheet";
import { type Undoable, UndoToast } from "../../undo-toast";
import { closedText, kindLabels, ProgressBar } from "../goal-progress";
import { EditGoalForm } from "./edit-goal-form";

/** Qué hoja está abierta: editar, comprar o el id de un abono. */
type Open = { type: "edit" | "buy" } | { type: "installment"; id: string };

export function BackToGoals() {
  return (
    <Link
      href="/metas"
      className="-ml-2 inline-flex h-12 items-center px-2 text-sm text-muted underline underline-offset-4"
    >
      Todas las metas
    </Link>
  );
}

export function GoalScreen({
  goal,
  today,
}: {
  goal: Goal | null;
  today: IsoDate;
}) {
  if (goal) return <ExistingGoal goal={goal} today={today} />;
  return (
    <h1 className="mt-4 text-2xl font-semibold tracking-tight">
      Esta meta no existe
    </h1>
  );
}

function ExistingGoal({ goal, today }: { goal: Goal; today: IsoDate }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [undoable, setUndoable] = useState<Undoable | null>(null);
  const close = () => setOpen(null);
  const finish = (done?: Undoable) => {
    close();
    setUndoable(done ?? null);
  };

  const pending = goal.installments.filter((i) => i.status === "pending");
  const paid = goal.installments.filter((i) => i.status === "paid");
  const isActive = goal.status === "active";
  const fields = { goalId: goal.id };
  const opened =
    open?.type === "installment" &&
    goal.installments.find((item) => item.id === open.id);
  const openInstallment = (id: string) => setOpen({ type: "installment", id });

  return (
    <>
      <Header goal={goal} />

      {isActive && (
        <div className="mt-6 flex flex-col gap-3 md:flex-row">
          {goal.kind === "purchase" && (
            <Button onClick={() => setOpen({ type: "buy" })}>
              Ya lo compré
            </Button>
          )}
          <Button variant="secondary" onClick={() => setOpen({ type: "edit" })}>
            Editar plan
          </Button>
        </div>
      )}

      <Installments title="Abonos que faltan" show={pending.length > 0}>
        {pending.map((item) => (
          <InstallmentRow
            key={item.id}
            item={item}
            late={isLate(item, today)}
            onOpen={openInstallment}
          />
        ))}
      </Installments>
      <Installments title="Abonos hechos" show={paid.length > 0} muted>
        {paid.map((item) => (
          <InstallmentRow key={item.id} item={item} onOpen={openInstallment} />
        ))}
      </Installments>

      {isActive && paid.length > 0 && (
        <div className="mt-10">
          <p className="text-sm text-muted">
            Si ya no la quieres, se quitan los abonos que faltan. Los hechos
            quedan en su mes.
          </p>
          <ActionButton
            variant="danger"
            command="cancelGoal"
            fields={fields}
            onDone={finish}
            label="Cancelar meta"
            confirmLabel="Toca otra vez para cancelarla"
          />
        </div>
      )}
      {paid.length === 0 && (
        <div className="mt-10">
          <DeleteButton
            command="removeGoal"
            fields={fields}
            onDone={finish}
            label="Borrar meta"
          />
        </div>
      )}

      {open?.type === "edit" && (
        <Sheet title="Editar plan" onClose={close}>
          <EditGoalForm goal={goal} today={today} onDone={() => finish()} />
        </Sheet>
      )}
      {open?.type === "buy" && (
        <Sheet title={`Ya compré ${goal.name}`} onClose={close}>
          <BuyForm goal={goal} today={today} onDone={() => finish()} />
        </Sheet>
      )}
      {opened && (
        <InstallmentSheet
          entry={opened}
          goal={goal}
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

function Header({ goal }: { goal: Goal }) {
  const { paid, remaining } = goalProgress(
    goal.targetAmount,
    goal.installments,
  );
  const isDebt = goal.kind === "debt";
  const last = lastPendingMonth(goal.installments);
  return (
    <header>
      <h1 className="text-2xl font-semibold tracking-tight break-words">
        {goal.name}
      </h1>
      <p className="text-muted">{kindLabels[goal.kind]}</p>
      {goal.status === "active" ? (
        <>
          <p className="mt-5 text-muted">{isDebt ? "Debes" : "Llevas"}</p>
          <p className="text-4xl font-semibold tracking-tight tabular-nums">
            {formatMoney(isDebt ? remaining : paid)}
          </p>
          <p className="mt-1 mb-4 text-muted">
            de {formatMoney(goal.targetAmount)}
            {last && ` · termina en ${formatMonth(last)}`}
          </p>
          <ProgressBar goal={goal} />
        </>
      ) : (
        <p className="mt-5 text-lg font-medium">{closedText(goal)}</p>
      )}
    </header>
  );
}

function Installments({
  title,
  show,
  muted = false,
  children,
}: {
  title: string;
  show: boolean;
  muted?: boolean;
  children: ReactNode;
}) {
  if (!show) return null;
  return (
    <section className={`mt-8 ${muted ? "text-muted" : ""}`}>
      <h2 className="mb-2 font-semibold">{title}</h2>
      <ul className="divide-y divide-border border-y border-border">
        {children}
      </ul>
    </section>
  );
}

function InstallmentRow({
  item,
  late = false,
  onOpen,
}: {
  item: Entry;
  late?: boolean;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(item.id ?? "")}
        className="flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-2 text-left hover:bg-surface-hover"
      >
        <span>
          <span className="inline-block first-letter:uppercase">
            {formatMonth(item.month)}
          </span>
          {late && <span className="block text-sm text-danger">Atrasado</span>}
          {item.paidOn && (
            <span className="block text-sm">
              Pagado el {formatDate(item.paidOn)}
            </span>
          )}
        </span>
        <span className="shrink-0 tabular-nums">
          {formatMoney(item.actualAmount ?? item.plannedAmount)}
        </span>
      </button>
    </li>
  );
}

function BuyForm({
  goal,
  today,
  onDone,
}: {
  goal: Goal;
  today: IsoDate;
  onDone: () => void;
}) {
  const [text, setText] = useState(groupThousands(String(goal.targetAmount)));
  const cost = parseMoney(text) ?? 0;
  const { paid, pending } = goalProgress(goal.targetAmount, goal.installments);

  return (
    <ActionForm
      command="finishGoal"
      onDone={onDone}
      submitLabel="Cerrar la meta"
      focusSubmit
    >
      <input type="hidden" name="goalId" value={goal.id} />
      <MoneyField
        label="Cuánto costó"
        name="cost"
        value={text}
        onChange={setText}
      />
      <div
        aria-live="polite"
        className="rounded-lg bg-surface-hover px-4 py-3 text-sm"
      >
        <p>Ya abonaste {formatMoney(paid)}, y eso ya está en tus gastos.</p>
        {cost > paid && (
          <p className="mt-1 font-medium">
            Los {formatMoney(cost - paid)} de diferencia se agregan como gasto
            del mes en que lo compraste.
          </p>
        )}
        {pending > 0 && (
          <p className="mt-1">Los abonos que faltan se quitan.</p>
        )}
      </div>
      <DateField label="Cuándo" defaultValue={today} />
      <p className="text-sm text-muted">
        Después de cerrarla, ya no se puede cambiar.
      </p>
    </ActionForm>
  );
}
