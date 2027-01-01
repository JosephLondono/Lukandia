import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import NextLink from "next/link";
import { AppShell } from "@/components/app-shell";
import { DemoProvider } from "./demo-provider";

export const metadata: Metadata = {
  title: { default: "Demo", template: "%s · Demo de Lukandia" },
};

/**
 * La app completa con datos inventados, en la memoria del navegador. No usa la
 * base de datos ni la sesión: no puede ver ni tocar datos reales.
 */
export default function DemoLayout({ children }: LayoutProps<"/demo">) {
  return (
    <>
      <p className="bg-accent px-5 py-2.5 text-center text-sm text-on-accent">
        Demo con datos inventados. Lo que cambies se queda en tu navegador y se
        borra al recargar.{" "}
        <NextLink
          href="/login"
          className="whitespace-nowrap underline underline-offset-4"
        >
          Salir de la demo
        </NextLink>
      </p>
      <DemoProvider migrations={migrations} data={data}>
        <AppShell>{children}</AppShell>
      </DemoProvider>
    </>
  );
}

// Se leen al compilar: son las mismas migraciones que usa la base real.
const folder = join(process.cwd(), "supabase");
const migrations = readdirSync(join(folder, "migrations"))
  .filter((name) => name.endsWith(".sql"))
  .sort()
  .map((name) => readFileSync(join(folder, "migrations", name), "utf8"));
const data = readFileSync(join(folder, "demo-data.sql"), "utf8");
