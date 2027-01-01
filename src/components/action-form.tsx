"use client";

import { unstable_rethrow } from "next/navigation";
import { type ReactNode, useState, useTransition } from "react";
import { Button } from "./button";

/** `null` si se guardó, o el mensaje para la persona si no. */
export type ActionResult = string | null;
type Action = (data: FormData) => Promise<ActionResult>;

function useAction(action: Action, onDone: () => void) {
  const [error, setError] = useState<ActionResult>(null);
  const [pending, startTransition] = useTransition();

  function run(data: FormData) {
    setError(null);
    startTransition(async () => {
      const problem = await attempt(action, data);
      if (problem) setError(problem);
      // Se cierra junto con la lista ya actualizada, no un instante antes.
      else startTransition(onDone);
    });
  }
  return { error, pending, run };
}

async function attempt(action: Action, data: FormData): Promise<ActionResult> {
  try {
    return await action(data);
  } catch (error) {
    // Las redirecciones de Next.js también llegan como error.
    unstable_rethrow(error);
    return "No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.";
  }
}

/** Formulario que conserva lo escrito si falla y evita guardar dos veces. */
export function ActionForm({
  action,
  onDone,
  submitLabel,
  children,
}: {
  action: Action;
  onDone: () => void;
  submitLabel: string;
  children: ReactNode;
}) {
  const { error, pending, run } = useAction(action, onDone);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) run(new FormData(event.currentTarget));
      }}
      className="flex flex-col gap-5"
    >
      {children}
      <ErrorMessage text={error} />
      <Button type="submit" disabled={pending}>
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}

/** Botón para borrar: pide un segundo toque antes de hacerlo. */
export function DeleteButton({
  action,
  fields,
  onDone,
  label,
}: {
  action: Action;
  fields: Record<string, string>;
  onDone: () => void;
  label: string;
}) {
  const { error, pending, run } = useAction(action, onDone);
  const [confirming, setConfirming] = useState(false);

  function handleClick() {
    if (!confirming) return setConfirming(true);
    const data = new FormData();
    for (const [name, value] of Object.entries(fields)) data.set(name, value);
    run(data);
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      <ErrorMessage text={error} />
      <Button variant="danger" disabled={pending} onClick={handleClick}>
        {pending
          ? "Borrando…"
          : confirming
            ? "Toca otra vez para borrar"
            : label}
      </Button>
    </div>
  );
}

function ErrorMessage({ text }: { text: ActionResult }) {
  return (
    <p role="alert" className="text-sm text-danger empty:hidden">
      {text}
    </p>
  );
}
