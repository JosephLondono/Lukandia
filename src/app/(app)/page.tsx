import Link from "next/link";
import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { listGoals } from "@/data/goals";
import { loadFinances } from "@/data/month";
import { withUser } from "@/data/with-user";
import { addMonths, type Month, monthOf } from "@/domain/dates";
import { monthOverview } from "@/domain/month-overview";
import { formatMonth, today } from "@/lib/dates-es";
import { MonthScreen } from "./month-screen";
import { monthFromUrl, monthHref } from "./month-url";

type Props = Pick<PageProps<"/">, "searchParams">;

export default function MonthPage({ searchParams }: Props) {
  return (
    <Page>
      <Suspense fallback={<Loading />}>
        <MonthContent searchParams={searchParams} />
      </Suspense>
    </Page>
  );
}

async function MonthContent({ searchParams }: Props) {
  await requireUser();
  const now = today();
  const current = monthOf(now);
  const month = monthFromUrl((await searchParams).mes) ?? current;
  const until = month > current ? month : current;
  const { finances, goals } = await withUser(async (tx) => ({
    finances: await loadFinances(tx, "2000-01-01", until),
    goals: await listGoals(tx),
  }));

  return (
    <>
      <MonthNav month={month} current={current} />
      <MonthScreen
        key={month}
        overview={monthOverview(finances, month, current)}
        recurring={finances.recurring}
        goals={goals}
        today={now}
      />
    </>
  );
}

function MonthNav({ month, current }: { month: Month; current: Month }) {
  return (
    <div className="mb-6">
      <div className="-mx-3 flex items-center justify-between">
        <Arrow
          month={addMonths(month, -1)}
          label="Mes anterior"
          path="M15 5l-7 7 7 7"
        />
        <h1 className="text-lg font-semibold first-letter:uppercase">
          {formatMonth(month)}
        </h1>
        <Arrow
          month={addMonths(month, 1)}
          label="Mes siguiente"
          path="M9 5l7 7-7 7"
        />
      </div>
      {month !== current && (
        <p className="text-center">
          <Link
            href="/"
            className="inline-flex h-11 items-center px-3 text-sm underline underline-offset-4"
          >
            Volver a este mes
          </Link>
        </p>
      )}
    </div>
  );
}

function Arrow({
  month,
  label,
  path,
}: {
  month: Month;
  label: string;
  path: string;
}) {
  return (
    <Link
      href={monthHref(month)}
      aria-label={`${label}, ${formatMonth(month)}`}
      className="flex size-12 items-center justify-center rounded-lg hover:bg-surface-hover"
    >
      <svg
        viewBox="0 0 24 24"
        className="size-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]"
        aria-hidden="true"
      >
        <path d={path} />
      </svg>
    </Link>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <p className="sr-only">Cargando tu mes…</p>
      <div className="h-12 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
      <div className="h-36 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
      <div className="h-72 animate-pulse rounded-xl bg-surface-hover motion-reduce:animate-none" />
    </div>
  );
}
