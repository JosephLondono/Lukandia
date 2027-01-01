/** Fecha ISO, `YYYY-MM-DD`. Se compara como texto, sin zonas horarias. */
export type IsoDate = string;
/** Un mes, representado por su día 1: `YYYY-MM-01`. */
export type Month = string;

export function monthOf(date: IsoDate): Month {
  const match = /^(\d{4})-(0[1-9]|1[0-2])-(\d{2})$/.exec(date);
  const day = Number(match?.[3]);
  const lastDay = match
    ? new Date(Date.UTC(Number(match[1]), Number(match[2]), 0)).getUTCDate()
    : 0;
  if (!match || day < 1 || day > lastDay) {
    throw new RangeError(`Fecha inválida: ${date}`);
  }
  return `${match[1]}-${match[2]}-01`;
}

export function dayOf(date: IsoDate): number {
  monthOf(date);
  return Number(date.slice(8));
}

export function addMonths(month: Month, count: number): Month {
  monthOf(month);
  const index =
    Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + count;
  const year = String(Math.floor(index / 12)).padStart(4, "0");
  return `${year}-${String((index % 12) + 1).padStart(2, "0")}-01`;
}

/** Un rango de meses, ambos incluidos. */
export type MonthRange = { from: Month; to: Month };

export function countMonths({ from, to }: MonthRange): number {
  const index = (month: Month) =>
    Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
  return index(to) - index(from) + 1;
}

/** El semestre de un mes: de enero a junio, o de julio a diciembre. */
export function semesterOf(month: Month): MonthRange {
  const year = month.slice(0, 4);
  return month.slice(5, 7) <= "06"
    ? { from: `${year}-01-01`, to: `${year}-06-01` }
    : { from: `${year}-07-01`, to: `${year}-12-01` };
}
