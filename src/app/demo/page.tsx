"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { loadMonthPage } from "@/data/pages";
import { monthOf } from "@/domain/dates";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../(app)/loading-blocks";
import { MonthNav } from "../(app)/month-nav";
import { MonthScreen } from "../(app)/month-screen";
import { monthFromUrl } from "../(app)/month-url";
import { DemoData } from "./demo-provider";

const loading = (
  <LoadingBlocks label="Cargando el mes…" heights={["h-12", "h-36", "h-72"]} />
);

export default function DemoMonthPage() {
  return (
    <Page>
      <Suspense fallback={loading}>
        <DemoMonth />
      </Suspense>
    </Page>
  );
}

function DemoMonth() {
  const now = today();
  const current = monthOf(now);
  const month = monthFromUrl(useSearchParams().get("mes")) ?? current;
  return (
    <>
      <MonthNav month={month} current={current} />
      <DemoData
        key={month}
        load={(tx) => loadMonthPage(tx, month, now)}
        loading={loading}
      >
        {(data) => <MonthScreen {...data} />}
      </DemoData>
    </>
  );
}
