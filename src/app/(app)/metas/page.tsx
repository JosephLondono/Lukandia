import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { loadGoalsPage } from "@/data/pages";
import { withUser } from "@/data/with-user";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../loading-blocks";
import { GoalsHeader, GoalsScreen } from "./goals-screen";

export const metadata: Metadata = { title: "Metas" };

export default function GoalsPage() {
  return (
    <Page>
      <GoalsHeader />
      <Suspense
        fallback={
          <LoadingBlocks
            label="Cargando tus metas…"
            heights={["h-24", "h-24"]}
          />
        }
      >
        <Goals />
      </Suspense>
    </Page>
  );
}

async function Goals() {
  await requireUser();
  const now = today();
  return <GoalsScreen {...(await withUser((tx) => loadGoalsPage(tx, now)))} />;
}
