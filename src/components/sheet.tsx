"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";

/**
 * Hoja que sube desde abajo en el celular, al alcance del pulgar, y ventana
 * centrada en el PC. Se muestra mientras esté montada.
 */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open) return;
    dialog.showModal();
    dialog.querySelector<HTMLElement>("input:not([type=hidden])")?.focus();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: Escape ya cierra el dialog.
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        // El fondo oscuro cuenta como el propio dialog.
        if (event.target === event.currentTarget) event.currentTarget.close();
      }}
      className="mx-auto mt-auto mb-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-surface text-foreground backdrop:bg-black/50 md:my-auto md:max-w-md md:rounded-2xl"
    >
      <div className="px-6 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">
            {title}
          </h2>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="-mr-3 h-12 cursor-pointer px-3 text-sm text-muted"
          >
            Cerrar
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
