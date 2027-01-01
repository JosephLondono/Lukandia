import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { listGoals } from "@/data/goals";
import { loadAllFinances } from "@/data/month";
import { withUser } from "@/data/with-user";
import { countMonths, monthOf } from "@/domain/dates";
import {
  leftoverByMonth,
  PLANNING_MONTHS,
  planTable,
} from "@/domain/plan-table";
import { today } from "@/lib/dates-es";
import { PlanScreen } from "./plan-screen";
import { planFromUrl, planHref } from "./plan-url";
import { RangePicker } from "./range-picker";

export const metadata: Metadata = { title: "Plan" };

type Props = Pick<PageProps<"/plan">, "searchParams">;

export default function PlanPage({ searchParams }: Props) {
  return (
    <Page wide>
      <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
      <Suspense fallback={<Loading />}>
        <PlanContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function PlanContent({ searchParams }: Props) {
  await requireUser();
  const now = today();
  const current = monthOf(now);
  const range = planFromUrl(await searchParams, current);
  const { finances, goals } = await withUser(async (tx) => ({
    finances: await loadAllFinances(tx),
    goals: await listGoals(tx),
  }));
  return (
    <>
      <RangePicker range={range} current={current} />
      <PlanScreen
        key={planHref(range)}
        table={planTable(finances, goals, range.from, countMonths(range))}
        leftovers={leftoverByMonth(finances, current, PLANNING_MONTHS)}
        goals={goals}
        recurring={finances.recurring}
        salaryRates={finances.salaryRates}
        today={now}
      />
    </>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="mt-8">
      <p className="sr-only">Cargando tu plan…</p>
      <div className="h-96 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
    </div>
  );
}
