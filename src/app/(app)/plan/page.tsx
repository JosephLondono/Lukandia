import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { listGoals } from "@/data/goals";
import { loadAllFinances } from "@/data/month";
import { withUser } from "@/data/with-user";
import { addMonths, type Month, monthOf } from "@/domain/dates";
import {
  leftoverByMonth,
  PLANNING_MONTHS,
  planTable,
} from "@/domain/plan-table";
import { formatMonth, today } from "@/lib/dates-es";
import { PlanScreen } from "./plan-screen";
import { planFromUrl, planHref, SPANS, type Span } from "./plan-url";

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
  const { from, span } = planFromUrl(await searchParams, current);
  const { finances, goals } = await withUser(async (tx) => ({
    finances: await loadAllFinances(tx),
    goals: await listGoals(tx),
  }));
  return (
    <>
      <Range from={from} span={span} current={current} />
      <PlanScreen
        key={`${from} ${span}`}
        table={planTable(finances, goals, from, span)}
        leftovers={leftoverByMonth(finances, current, PLANNING_MONTHS)}
        goals={goals}
        recurring={finances.recurring}
        salaryRates={finances.salaryRates}
        today={now}
      />
    </>
  );
}

const link =
  "inline-flex h-12 items-center rounded-lg px-3 text-sm hover:bg-surface-hover";

function Range({
  from,
  span,
  current,
}: {
  from: Month;
  span: Span;
  current: Month;
}) {
  return (
    <nav aria-label="Meses del plan" className="mt-2 mb-4">
      <p className="text-muted">
        {formatMonth(from)} a {formatMonth(addMonths(from, span - 1))}
      </p>
      <div className="-mx-3 flex flex-wrap items-center">
        <Link href={planHref(addMonths(from, -span), span)} className={link}>
          Anteriores
        </Link>
        <Link href={planHref(addMonths(from, span), span)} className={link}>
          Siguientes
        </Link>
        {from !== current && (
          <Link href={planHref(current, span)} className={link}>
            Desde hoy
          </Link>
        )}
        {SPANS.map((option) => (
          <Link
            key={option}
            href={planHref(from, option)}
            aria-current={option === span ? "true" : undefined}
            className={`${link} text-muted aria-[current]:font-semibold aria-[current]:text-accent`}
          >
            {option} meses
          </Link>
        ))}
      </div>
    </nav>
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
