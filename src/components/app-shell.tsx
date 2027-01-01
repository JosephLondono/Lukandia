import type { ReactNode } from "react";
import { Nav } from "./nav";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <Nav />
      <main className="w-full min-w-0 flex-1 px-5 pt-6 pb-28 md:px-10 md:py-10">
        {children}
      </main>
    </div>
  );
}
