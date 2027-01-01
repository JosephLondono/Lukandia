"use client";

import { useEffect, useEffectEvent } from "react";
import { type ActionResult, useAction } from "@/components/action-form";

/** Algo que se acaba de hacer y se puede revertir. */
export type Undoable = {
  id: number;
  text: string;
  undo: (data: FormData) => Promise<ActionResult>;
  fields: Record<string, string>;
};

const VISIBLE_MS = 8_000;

export function UndoToast({
  undoable,
  onClose,
}: {
  undoable: Undoable;
  onClose: () => void;
}) {
  const { error, pending, run } = useAction(undoable.undo, onClose);
  const close = useEffectEvent(onClose);

  useEffect(() => {
    // Mientras se deshace o hay un error, el aviso se queda.
    if (pending || error) return;
    const timer = setTimeout(() => close(), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [pending, error]);

  function handleUndo() {
    const data = new FormData();
    for (const [name, value] of Object.entries(undoable.fields)) {
      data.set(name, value);
    }
    run(data);
  }

  return (
    <div className="fixed inset-x-5 bottom-[calc(9rem+env(safe-area-inset-bottom))] z-20 flex min-h-14 items-center justify-between gap-4 rounded-lg bg-foreground px-4 text-background shadow-lg md:inset-x-auto md:right-8 md:bottom-8 md:min-w-80">
      <output className="min-w-0 py-2 break-words">
        {error ?? undoable.text}
      </output>
      <button
        type="button"
        onClick={handleUndo}
        disabled={pending}
        className="h-12 shrink-0 cursor-pointer px-2 font-semibold underline underline-offset-4"
      >
        {pending ? "Un momento…" : "Deshacer"}
      </button>
    </div>
  );
}
