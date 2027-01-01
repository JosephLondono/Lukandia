import type { Goal } from "@/data/goals";
import { goalProgress } from "@/domain/goals";
import { formatMoney } from "@/domain/money";

export const kindLabels = {
  debt: "Deuda",
  saving: "Ahorro",
  purchase: "Compra",
};

/** Una deuda baja hasta cero; un ahorro o una compra suben hasta el total. */
export function ProgressBar({ goal }: { goal: Goal }) {
  const { paid, remaining } = goalProgress(
    goal.targetAmount,
    goal.installments,
  );
  const shown = goal.kind === "debt" ? remaining : paid;
  const percent = Math.min(100, Math.max(0, (shown / goal.targetAmount) * 100));
  return (
    // El mismo dato va escrito al lado.
    <div
      aria-hidden="true"
      className="h-2 overflow-hidden rounded-full bg-border"
    >
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

/** Cómo terminó una meta cerrada. */
export function closedText(goal: Goal): string {
  const { paid } = goalProgress(goal.targetAmount, goal.installments);
  if (goal.status === "cancelled") {
    return `Cancelada · abonaste ${formatMoney(paid)}`;
  }
  const total = formatMoney(goal.targetAmount);
  if (goal.kind === "purchase") return `Comprado por ${total}`;
  return goal.kind === "debt" ? `Pagada · ${total}` : `Completado · ${total}`;
}
