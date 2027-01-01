import { Suspense } from "react";
import { Page } from "@/components/page";
import { requireUser } from "@/data/auth";
import { loadMonthPage } from "@/data/pages";
import { withUser } from "@/data/with-user";
import { monthOf } from "@/domain/dates";
import { today } from "@/lib/dates-es";
import { LoadingBlocks } from "./loading-blocks";
import { MonthNav } from "./month-nav";
import { MonthScreen } from "./month-screen";
import { monthFromUrl } from "./month-url";

type Props = Pick<PageProps<"/">, "searchParams">;

export default function MonthPage({ searchParams }: Props) {
  return (
    <Page>
      <Suspense
        fallback={
          <LoadingBlocks
            label="Cargando tu mes…"
            heights={["h-12", "h-36", "h-72"]}
          />
        }
      >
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
  const data = await withUser((tx) => loadMonthPage(tx, month, now));
  return (
    <>
      <MonthNav month={month} current={current} />
      <MonthScreen key={month} {...data} />
    </>
  );
}
