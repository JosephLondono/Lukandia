import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { listGoals } from "@/data/goals";
import { loadFinances } from "@/data/month";
import { withUser } from "@/data/with-user";
import { monthOf } from "@/domain/dates";
import { leftoverByMonth, PLANNING_MONTHS } from "@/domain/plan-table";
import { today } from "@/lib/dates-es";
import { GoalsScreen } from "./goals-screen";

export const metadata: Metadata = { title: "Metas" };

export default function GoalsPage() {
  return (
    <Page>
      <h1 className="text-2xl font-semibold tracking-tight">Metas</h1>
      <p className="mt-1 text-muted">Deudas, ahorros y compras.</p>
      <Suspense fallback={<Loading />}>
        <Goals />
      </Suspense>
    </Page>
  );
}

async function Goals() {
  await requireUser();
  const now = today();
  // Los meses siguientes, para mostrar cómo queda el sobrante al planear.
  const { goals, finances } = await withUser(async (tx) => ({
    goals: await listGoals(tx),
    finances: await loadFinances(tx, monthOf(now), "2099-12-01"),
  }));
  return (
    <GoalsScreen
      goals={goals}
      leftovers={leftoverByMonth(finances, monthOf(now), PLANNING_MONTHS)}
      today={now}
    />
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="mt-8 flex flex-col gap-4">
      <p className="sr-only">Cargando tus metas…</p>
      <div className="h-24 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
      <div className="h-24 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
    </div>
  );
}
