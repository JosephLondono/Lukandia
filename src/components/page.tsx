import type { ReactNode } from "react";

/** Ancho de lectura de una página. `wide` es para tablas. */
export function Page({
  wide = false,
  children,
}: {
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`mx-auto w-full ${wide ? "max-w-7xl" : "max-w-2xl"}`}>
      {children}
    </div>
  );
}
