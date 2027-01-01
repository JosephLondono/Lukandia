"use client";

import { useParams } from "next/navigation";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { loadGoalPage } from "@/data/pages";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../../../(app)/loading-blocks";
import { BackToGoals, GoalScreen } from "../../../(app)/metas/[id]/goal-screen";
import { DemoData } from "../../demo-provider";

const loading = (
  <LoadingBlocks label="Cargando la meta…" heights={["h-32", "h-64"]} />
);

export default function DemoGoalPage() {
  return (
    <Page>
      <BackToGoals />
      <Suspense fallback={loading}>
        <DemoGoal />
      </Suspense>
    </Page>
  );
}

function DemoGoal() {
  const { id } = useParams<{ id: string }>();
  return (
    <DemoData
      key={id}
      load={(tx) => loadGoalPage(tx, id, today())}
      loading={loading}
    >
      {(data) => <GoalScreen {...data} />}
    </DemoData>
  );
}
