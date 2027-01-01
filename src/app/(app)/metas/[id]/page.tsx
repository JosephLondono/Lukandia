import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { listGoals } from "@/data/goals";
import { withUser } from "@/data/with-user";
import { today } from "@/lib/dates-es";
import { GoalScreen } from "./goal-screen";

export const metadata: Metadata = { title: "Meta" };

type Props = Pick<PageProps<"/metas/[id]">, "params">;

export default function GoalPage({ params }: Props) {
  return (
    <Page>
      <Link
        href="/metas"
        className="-ml-2 inline-flex h-12 items-center px-2 text-sm text-muted underline underline-offset-4"
      >
        Todas las metas
      </Link>
      <Suspense fallback={<Loading />}>
        <GoalContent params={params} />
      </Suspense>
    </Page>
  );
}

async function GoalContent({ params }: Props) {
  await requireUser();
  const { id } = await params;
  const goals = await withUser(listGoals);
  const goal = goals.find((item) => item.id === id);
  if (!goal) {
    return (
      <h1 className="mt-4 text-2xl font-semibold tracking-tight">
        Esta meta no existe
      </h1>
    );
  }
  return <GoalScreen goal={goal} today={today()} />;
}

function Loading() {
  return (
    <div aria-busy="true" className="mt-4 flex flex-col gap-4">
      <p className="sr-only">Cargando la meta…</p>
      <div className="h-32 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
    </div>
  );
}
