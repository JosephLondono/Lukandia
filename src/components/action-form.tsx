"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type ComponentProps,
  type ReactNode,
  useState,
  useTransition,
} from "react";
import type { CommandName } from "@/commands";
import type { ActionResult } from "@/commands/command";
import { useApp } from "./app-context";
import { Button } from "./button";

/** Guarda un cambio y dice si está en curso o si hubo un problema. */
export function useAction(onDone: () => void) {
  const app = useApp();
  const [error, setError] = useState<ActionResult>(null);
  const [pending, startTransition] = useTransition();

  function run(command: CommandName, data: FormData) {
    setError(null);
    startTransition(async () => {
      const problem = await attempt(() => app.run(command, data));
      if (problem) setError(problem);
      // Se cierra junto con la lista ya actualizada, no un instante antes.
      else startTransition(onDone);
    });
  }
  return { error, pending, run };
}

async function attempt(
  save: () => Promise<ActionResult>,
): Promise<ActionResult> {
  try {
    return await save();
  } catch (error) {
    // Las redirecciones de Next.js también llegan como error.
    unstable_rethrow(error);
    return "No pudimos conectarnos. Revisa tu internet e inténtalo de nuevo.";
  }
}

/** Formulario que conserva lo escrito si falla y evita guardar dos veces. */
export function ActionForm({
  command,
  onDone,
  submitLabel,
  focusSubmit,
  disabled = false,
  children,
}: {
  command: CommandName;
  onDone: () => void;
  submitLabel: string;
  /** Para confirmar sin abrir el teclado. */
  focusSubmit?: boolean;
  /** Mientras falte algo para poder guardar. */
  disabled?: boolean;
  children: ReactNode;
}) {
  const { error, pending, run } = useAction(onDone);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending && !disabled)
          run(command, new FormData(event.currentTarget));
      }}
      className="flex flex-col gap-5"
    >
      {children}
      <ErrorMessage text={error} />
      <Button
        type="submit"
        disabled={pending || disabled}
        data-autofocus={focusSubmit}
      >
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}

type ActionButtonProps = {
  command: CommandName;
  fields: Record<string, string>;
  onDone: () => void;
  label: string;
};

/** Botón que hace algo sin formulario, por ejemplo omitir o deshacer. */
export function ActionButton({
  variant = "secondary",
  confirmLabel,
  focused,
  ...props
}: ActionButtonProps & {
  variant?: ComponentProps<typeof Button>["variant"];
  /** Si está, pide un segundo toque con este texto. */
  confirmLabel?: string;
  /** Recibe el foco al abrir la hoja. */
  focused?: boolean;
}) {
  const { error, pending, run } = useAction(props.onDone);
  const [confirming, setConfirming] = useState(false);

  function handleClick() {
    if (confirmLabel && !confirming) return setConfirming(true);
    const data = new FormData();
    for (const [name, value] of Object.entries(props.fields)) {
      data.set(name, value);
    }
    run(props.command, data);
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      <ErrorMessage text={error} />
      <Button
        variant={variant}
        disabled={pending}
        onClick={handleClick}
        data-autofocus={focused}
      >
        {pending ? "Un momento…" : confirming ? confirmLabel : props.label}
      </Button>
    </div>
  );
}

/** Botón para borrar: pide un segundo toque antes de hacerlo. */
export function DeleteButton(props: ActionButtonProps) {
  return (
    <ActionButton
      {...props}
      variant="danger"
      confirmLabel="Toca otra vez para borrar"
    />
  );
}

function ErrorMessage({ text }: { text: ActionResult }) {
  return (
    <p role="alert" className="text-sm text-danger empty:hidden">
      {text}
    </p>
  );
}
