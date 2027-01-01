"use client";

import NextLink from "next/link";
import { type ComponentProps, createContext, type ReactNode, use } from "react";
import type { CommandName } from "@/commands";
import type { ActionResult } from "@/commands/command";

type App = {
  /** Guarda un cambio: en el servidor, o en el navegador si es la demo. */
  run: (name: CommandName, form: FormData) => Promise<ActionResult>;
  /** Lo que va antes de cada ruta: vacío, o `/demo`. */
  base: string;
};

const AppContext = createContext<App | null>(null);

export function AppProvider({
  children,
  run,
  base,
}: App & { children: ReactNode }) {
  return <AppContext value={{ run, base }}>{children}</AppContext>;
}

export function useApp(): App {
  const app = use(AppContext);
  if (!app) throw new Error("Falta AppProvider");
  return app;
}

/** `/?mes=2030-03` en la demo es `/demo?mes=2030-03`. */
export function withBase(base: string, path: string): string {
  if (!base) return path;
  return path === "/" || path.startsWith("/?")
    ? base + path.slice(1)
    : base + path;
}

/** Enlace entre páginas de la app, que también sirve en la demo. */
export function Link({
  href,
  ...props
}: ComponentProps<typeof NextLink> & { href: string }) {
  const { base } = useApp();
  return <NextLink {...props} href={withBase(base, href)} />;
}
