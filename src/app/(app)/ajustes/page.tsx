import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { listSalaryRates, listSavedSalaryMonths } from "@/data/incomes";
import { listRecurring } from "@/data/recurring";
import { withUser } from "@/data/with-user";
import { today } from "@/lib/dates-es";
import { ExpensesSection } from "./expenses-section";
import { SalarySection } from "./salary-section";

export const metadata: Metadata = { title: "Ajustes" };

export default function SettingsPage() {
  return (
    <Page>
      <h1 className="text-2xl font-semibold tracking-tight">Ajustes</h1>
      <p className="mt-1 text-muted">Lo que se repite cada mes.</p>
      <Suspense fallback={<Loading />}>
        <Settings />
      </Suspense>
    </Page>
  );
}

async function Settings() {
  const user = await requireUser();
  const { rates, savedMonths, recurring } = await withUser(async (tx) => ({
    rates: await listSalaryRates(tx),
    savedMonths: await listSavedSalaryMonths(tx),
    recurring: await listRecurring(tx),
  }));
  const now = today();

  return (
    <div className="mt-8 flex flex-col gap-12">
      <SalarySection rates={rates} savedMonths={savedMonths} today={now} />
      <ExpensesSection recurring={recurring} today={now} />
      <section aria-labelledby="account">
        <h2 id="account" className="text-lg font-semibold">
          Cuenta
        </h2>
        <p className="mt-1 break-words text-muted">{user.email}</p>
        <form method="post" action="/auth/sign-out">
          <button
            type="submit"
            className="-ml-2 h-12 cursor-pointer px-2 text-sm underline underline-offset-4"
          >
            Salir
          </button>
        </form>
      </section>
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="mt-8 flex flex-col gap-4">
      <p className="sr-only">Cargando tus ajustes…</p>
      <div className="h-32 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
    </div>
  );
}
