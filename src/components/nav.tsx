"use client";

import { useSelectedLayoutSegment } from "next/navigation";
import { Suspense } from "react";
import { Link } from "./app-context";

const items = [
  { href: "/", label: "Mes", icon: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  {
    href: "/metas",
    label: "Metas",
    icon: "M6 21V4M6 5h11l-2.5 3.5L17 12H6",
  },
  { href: "/plan", label: "Plan", icon: "M5 20V12M12 20V5M19 20V9" },
  {
    href: "/ajustes",
    label: "Ajustes",
    icon: "M4 8h9M17 8h3M4 16h3M11 16h9M15 5.5v5M9 13.5v5",
  },
] as const;

/** Barra inferior en el celular y lateral en el PC. */
export function Nav() {
  // El menú aparece de inmediato; la sección actual se marca al conocerla.
  return (
    <Suspense fallback={<Links section={null} />}>
      <CurrentLinks />
    </Suspense>
  );
}

function CurrentLinks() {
  return <Links section={useSelectedLayoutSegment() ?? ""} />;
}

function Links({ section }: { section: string | null }) {
  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] md:sticky md:top-0 md:h-dvh md:w-56 md:shrink-0 md:border-t-0 md:border-r md:px-3 md:py-6"
    >
      <p className="mb-6 hidden px-3 text-lg font-semibold tracking-tight md:block">
        Lukandia
      </p>
      <ul className="grid grid-cols-4 md:flex md:flex-col md:gap-1">
        {items.map(({ href, label, icon }) => {
          const current = href === `/${section}`;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className="flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted aria-[current]:font-semibold aria-[current]:text-accent md:h-12 md:flex-row md:justify-start md:gap-3 md:rounded-lg md:px-3 md:text-base md:hover:bg-surface-hover"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="size-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
                  aria-hidden="true"
                >
                  <path d={icon} />
                </svg>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
