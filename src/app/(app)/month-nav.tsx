import { Link } from "@/components/app-context";
import { addMonths, type Month } from "@/domain/dates";
import { formatMonth } from "@/lib/dates-es";
import { monthHref } from "./month-url";

export function MonthNav({ month, current }: { month: Month; current: Month }) {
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
