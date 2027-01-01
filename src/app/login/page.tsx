import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { safePath } from "@/lib/safe-path";
import type { LoginError } from "../auth/respond";
import { GoogleLogo } from "./google-logo";

export const metadata: Metadata = { title: "Entrar" };

const messages: Record<LoginError, string> = {
  cancelled: "Cancelaste el ingreso. Inténtalo de nuevo cuando quieras.",
  "not-allowed": "Esa cuenta no tiene acceso. Prueba con otra cuenta.",
  failed: "No pudimos iniciar la sesión. Inténtalo de nuevo.",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-12">
      <div className="w-full max-w-sm">
        <h1 className="text-3xl font-semibold tracking-tight">Lukandia</h1>
        <p className="mt-2 text-muted">Tus cuentas del mes, claras.</p>
        <Suspense fallback={<div className="mt-10 h-12" />}>
          <LoginForm searchParams={searchParams} />
        </Suspense>
        <p className="mt-10 border-t border-border pt-6 text-sm text-muted">
          ¿Quieres ver cómo funciona?{" "}
          <Link
            href="/demo"
            prefetch={false}
            className="inline-flex min-h-11 items-center text-foreground underline underline-offset-4"
          >
            Prueba la demo, sin cuenta
          </Link>
        </p>
      </div>
    </main>
  );
}

async function LoginForm({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const { error, next } = await searchParams;
  const message =
    typeof error === "string" && Object.hasOwn(messages, error)
      ? messages[error as LoginError]
      : null;

  return (
    <form method="post" action="/auth/google" className="mt-10">
      {message && (
        <p
          role="alert"
          className="mb-4 rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm"
        >
          {message}
        </p>
      )}
      <input type="hidden" name="next" value={safePath(next)} />
      <button
        type="submit"
        className="flex h-12 w-full cursor-pointer items-center justify-center gap-3 rounded-lg border border-border bg-surface px-4 font-medium transition-colors hover:bg-surface-hover"
      >
        <GoogleLogo />
        Continuar con Google
      </button>
      {process.env.NODE_ENV === "development" && (
        <button
          type="submit"
          formAction="/auth/dev"
          className="mt-3 h-12 w-full cursor-pointer rounded-lg text-sm text-muted underline underline-offset-4"
        >
          Usuario de prueba (solo en desarrollo)
        </button>
      )}
    </form>
  );
}
