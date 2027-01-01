import { Suspense } from "react";
import { requireUser } from "@/data/auth";

export default function Home() {
  return (
    <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-4">
      <header className="flex min-h-12 items-center justify-between gap-4">
        <span className="text-lg font-semibold tracking-tight">Lukandia</span>
        <form method="post" action="/auth/sign-out">
          <button
            type="submit"
            className="h-12 cursor-pointer px-2 text-sm text-muted underline underline-offset-4"
          >
            Salir
          </button>
        </form>
      </header>
      <main className="flex flex-1 flex-col justify-center pb-16">
        <h1 className="text-2xl font-semibold tracking-tight">
          Ya estás dentro
        </h1>
        <Suspense
          fallback={<p className="mt-2 text-muted">Cargando tu cuenta…</p>}
        >
          <Account />
        </Suspense>
      </main>
    </div>
  );
}

async function Account() {
  const user = await requireUser();
  return (
    <p className="mt-2 break-words text-muted">
      Entraste como {user.email}. Aquí verás tu mes.
    </p>
  );
}
