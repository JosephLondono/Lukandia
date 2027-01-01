import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { loadGoalPage } from "@/data/pages";
import { withUser } from "@/data/with-user";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "../../loading-blocks";
import { BackToGoals, GoalScreen } from "./goal-screen";

export const metadata: Metadata = { title: "Meta" };

type Props = Pick<PageProps<"/metas/[id]">, "params">;

export default function GoalPage({ params }: Props) {
  return (
    <Page>
      <BackToGoals />
      <Suspense
        fallback={
          <LoadingBlocks label="Cargando la meta…" heights={["h-32", "h-64"]} />
        }
      >
        <GoalContent params={params} />
      </Suspense>
    </Page>
  );
}

async function GoalContent({ params }: Props) {
  await requireUser();
  const { id } = await params;
  const now = today();
  return (
    <GoalScreen {...(await withUser((tx) => loadGoalPage(tx, id, now)))} />
  );
}
