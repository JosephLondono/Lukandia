"use client";

import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/button";
import type { Month } from "@/domain/dates";
import { shortMonths } from "@/domain/plan-table";
import { formatMonth } from "@/lib/dates-es";
import { addGoal } from "../metas/actions";
import {
  GoalDraftFields,
  PlanPreview,
  type useGoalDraft,
} from "../metas/new-goal-form";

/** Una meta de prueba. Se ve arriba, y solo se guarda si se confirma. */
export function Simulation({
  draft,
  leftovers,
  onClose,
}: {
  draft: ReturnType<typeof useGoalDraft>;
  leftovers: Record<Month, number>;
  onClose: () => void;
}) {
  return (
    <section
      aria-labelledby="simulation"
      className="mt-4 max-w-2xl rounded-xl border border-border bg-surface px-5 py-5"
    >
      <h2 id="simulation" className="text-lg font-semibold">
        ¿Y si…?
      </h2>
      <p className="mt-1 mb-5 text-sm text-muted">
        Escribe el total y cómo lo pagarías: los meses de arriba muestran cómo
        quedarían. No se guarda nada hasta que confirmes.
      </p>
      <ActionForm
        action={addGoal}
        onDone={onClose}
        submitLabel="Guardar como meta"
        disabled={typeof draft.plan === "string"}
      >
        <GoalDraftFields draft={draft} />
        {Array.isArray(draft.plan) && (
          <>
            <Verdict months={shortMonths(draft.plan, leftovers)} />
            <PlanPreview plan={draft.plan} leftovers={leftovers} />
          </>
        )}
      </ActionForm>
      <Button variant="secondary" className="mt-3 w-full" onClick={onClose}>
        Descartar
      </Button>
    </section>
  );
}

const VISIBLE = 3;

function Verdict({ months }: { months: Month[] }) {
  const rest = months.length - VISIBLE;
  return (
    <p
      aria-live="polite"
      className={`rounded-lg px-4 py-3 text-sm ${months.length > 0 ? "border border-danger/40 bg-danger/10" : "bg-surface-hover"}`}
    >
      {months.length === 0
        ? "Te alcanza: ningún mes queda en negativo."
        : `No alcanza en ${months.slice(0, VISIBLE).map(formatMonth).join(", ")}${rest > 0 ? ` y ${rest} más` : ""}.`}
    </p>
  );
}
