"use client";

import type { Goal } from "@/data/goals";
import type { IsoDate } from "@/domain/dates";
import type { PlanItem } from "@/domain/plan-table";
import { EntrySheet } from "./entry-sheet";
import { IncomeSheet } from "./income-sheet";
import { InstallmentSheet } from "./installment-sheet";
import type { Undoable } from "./undo-toast";

/** El detalle de cualquier ingreso, gasto o abono. */
export function ItemSheet({
  item,
  goals,
  ...props
}: {
  item: PlanItem;
  goals: readonly Goal[];
  today: IsoDate;
  onClose: () => void;
  onDone: (undoable?: Undoable) => void;
}) {
  if (item.type === "income") {
    return <IncomeSheet income={item.income} {...props} />;
  }
  const goal = goals.find(({ id }) => id === item.entry.goalId);
  return goal ? (
    <InstallmentSheet entry={item.entry} goal={goal} linkToGoal {...props} />
  ) : (
    <EntrySheet entry={item.entry} {...props} />
  );
}
