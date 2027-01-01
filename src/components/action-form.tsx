"use client";

import { unstable_rethrow } from "next/navigation";
import {
  type ComponentProps,
  type ReactNode,
  useState,
  useTransition,
} from "react";
import { Button } from "./button";

/** `null` si se guardó, o el mensaje para la persona si no. */
export type ActionResult = string | null;
type Action = (data: FormData) => Promise<ActionResult>;

export function useAction(action: Action, onDone: () => void) {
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
  focusSubmit,
  disabled = false,
  children,
}: {
  action: Action;
  onDone: () => void;
  submitLabel: string;
  /** Para confirmar sin abrir el teclado. */
  focusSubmit?: boolean;
  /** Mientras falte algo para poder guardar. */
  disabled?: boolean;
  children: ReactNode;
}) {
  const { error, pending, run } = useAction(action, onDone);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending && !disabled) run(new FormData(event.currentTarget));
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
  action: Action;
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
  const { error, pending, run } = useAction(props.action, props.onDone);
  const [confirming, setConfirming] = useState(false);

  function handleClick() {
    if (confirmLabel && !confirming) return setConfirming(true);
    const data = new FormData();
    for (const [name, value] of Object.entries(props.fields)) {
      data.set(name, value);
    }
    run(data);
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
