import "server-only";
import { loadMonth } from "@/data/month";
import type { Transaction } from "@/data/run-as-user";
import type { Month } from "@/domain/dates";
import { entryKey, incomeKey } from "@/domain/month-view";
import { Rejected } from "@/domain/rejected";

// Las acciones buscan el registro en su mes en vez de confiar en lo que envía
// el navegador: así el valor planeado siempre sale de la base.

const GONE = "Ese registro ya no existe. Recarga la página.";

export async function findEntry(tx: Transaction, month: Month, key: string) {
  const { entries } = await loadMonth(tx, month);
  const entry = entries.find((item) => entryKey(item) === key);
  if (!entry) throw new Rejected(GONE);
  // Cambiar un abono reacomoda los demás: tiene sus propias acciones.
  if (entry.goalId) {
    throw new Rejected("Los abonos de una meta se cambian desde Metas.");
  }
  return entry;
}

export async function findIncome(tx: Transaction, month: Month, key: string) {
  const { incomes } = await loadMonth(tx, month);
  const income = incomes.find((item) => incomeKey(item) === key);
  if (!income) throw new Rejected(GONE);
  return income;
}
