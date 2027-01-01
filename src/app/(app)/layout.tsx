import { AppProvider } from "@/components/app-context";
import { AppShell } from "@/components/app-shell";
import { runCommand } from "./run-command";

/** Páginas privadas: proxy.ts pide la sesión, y las que leen datos la comprueban. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <AppProvider run={runCommand} base="">
      <AppShell>{children}</AppShell>
    </AppProvider>
  );
}
