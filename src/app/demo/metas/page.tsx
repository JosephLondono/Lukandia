"use client";

import { Page } from "@/components/page";
import { loadGoalsPage } from "@/data/pages";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../../(app)/loading-blocks";
import { GoalsHeader, GoalsScreen } from "../../(app)/metas/goals-screen";
import { DemoData } from "../demo-provider";

export default function DemoGoalsPage() {
  return (
    <Page>
      <GoalsHeader />
      <DemoData
        load={(tx) => loadGoalsPage(tx, today())}
        loading={
          <LoadingBlocks
            label="Cargando las metas…"
            heights={["h-24", "h-24"]}
          />
        }
      >
        {(data) => <GoalsScreen {...data} />}
      </DemoData>
    </Page>
  );
}
