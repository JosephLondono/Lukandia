"use client";

import { Button } from "@/components/button";
import { Page } from "@/components/page";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Page>
      <div role="alert">
        <h1 className="text-2xl font-semibold tracking-tight">
          No pudimos cargar esta página
        </h1>
        <p className="mt-2 mb-6 text-muted">
          Tus datos están guardados. Inténtalo de nuevo en un momento.
        </p>
        <Button onClick={reset}>Reintentar</Button>
      </div>
    </Page>
  );
}
