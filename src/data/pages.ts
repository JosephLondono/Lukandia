import {
  countMonths,
  type IsoDate,
  type Month,
  type MonthRange,
  monthOf,
} from "@/domain/dates";
import { monthOverview } from "@/domain/month-overview";
import {
  leftoverByMonth,
  PLANNING_MONTHS,
  planTable,
} from "@/domain/plan-table";
import { listGoals } from "./goals";
import { listSalaryRates, listSavedSalaryMonths } from "./incomes";
import { loadAllFinances, loadFinances } from "./month";
import { listRecurring } from "./recurring";
import type { Transaction } from "./run-as-user";

// Lo que necesita cada pantalla. Lo usan la app y la demo.

export async function loadMonthPage(
  tx: Transaction,
  month: Month,
  today: IsoDate,
) {
  const current = monthOf(today);
  const until = month > current ? month : current;
  const finances = await loadFinances(tx, "2000-01-01", until);
  return {
    overview: monthOverview(finances, month, current),
    recurring: finances.recurring,
    goals: await listGoals(tx),
    today,
  };
}

export async function loadGoalsPage(tx: Transaction, today: IsoDate) {
  const current = monthOf(today);
  // Los meses siguientes, para mostrar cómo queda el sobrante al planear.
  const finances = await loadFinances(tx, current, "2099-12-01");
  return {
    goals: await listGoals(tx),
    leftovers: leftoverByMonth(finances, current, PLANNING_MONTHS),
    today,
  };
}

export async function loadGoalPage(
  tx: Transaction,
  id: string,
  today: IsoDate,
) {
  const goals = await listGoals(tx);
  return { goal: goals.find((goal) => goal.id === id) ?? null, today };
}

export async function loadPlanPage(
  tx: Transaction,
  range: MonthRange,
  today: IsoDate,
) {
  const finances = await loadAllFinances(tx);
  const goals = await listGoals(tx);
  return {
    table: planTable(finances, goals, range.from, countMonths(range)),
    leftovers: leftoverByMonth(finances, monthOf(today), PLANNING_MONTHS),
    goals,
    recurring: finances.recurring,
    salaryRates: finances.salaryRates,
    today,
  };
}

export async function loadSettingsPage(tx: Transaction, today: IsoDate) {
  return {
    rates: await listSalaryRates(tx),
    savedMonths: await listSavedSalaryMonths(tx),
    recurring: await listRecurring(tx),
    today,
  };
}
