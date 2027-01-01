import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { loadPlanPage } from "@/data/pages";
import { withUser } from "@/data/with-user";
import { monthOf } from "@/domain/dates";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../loading-blocks";
import { PlanScreen } from "./plan-screen";
import { planFromUrl, planHref } from "./plan-url";
import { RangePicker } from "./range-picker";

export const metadata: Metadata = { title: "Plan" };

type Props = Pick<PageProps<"/plan">, "searchParams">;

export default function PlanPage({ searchParams }: Props) {
  return (
    <Page wide>
      <h1 className="text-2xl font-semibold tracking-tight">Plan</h1>
      <Suspense
        fallback={
          <LoadingBlocks label="Cargando tu plan…" heights={["h-20", "h-96"]} />
        }
      >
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
  const data = await withUser((tx) => loadPlanPage(tx, range, now));
  return (
    <>
      <RangePicker range={range} current={current} />
      <PlanScreen key={planHref(range)} {...data} />
    </>
  );
}
