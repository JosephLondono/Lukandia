"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { loadPlanPage } from "@/data/pages";
import { monthOf } from "@/domain/dates";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../../(app)/loading-blocks";
import { PlanScreen } from "../../(app)/plan/plan-screen";
import { planFromUrl, planHref } from "../../(app)/plan/plan-url";
import { RangePicker } from "../../(app)/plan/range-picker";
import { DemoData } from "../demo-provider";

const loading = (
  <LoadingBlocks label="Cargando el plan…" heights={["h-20", "h-96"]} />
);

export default function DemoPlanPage() {
  return (
    <Page wide>
      <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
      <Suspense fallback={loading}>
        <DemoPlan />
      </Suspense>
    </Page>
  );
}

function DemoPlan() {
  const now = today();
  const current = monthOf(now);
  const params = Object.fromEntries(useSearchParams());
  const range = planFromUrl(params, current);
  return (
    <>
      <RangePicker range={range} current={current} />
      <DemoData
        key={planHref(range)}
        load={(tx) => loadPlanPage(tx, range, now)}
        loading={loading}
      >
        {(data) => <PlanScreen {...data} />}
      </DemoData>
    </>
  );
}
