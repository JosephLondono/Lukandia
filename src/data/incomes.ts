import { eq } from "drizzle-orm";
import type { IsoDate, Month } from "@/domain/dates";
import type { SalaryRate } from "@/domain/salary";
import type { Transaction } from "./run-as-user";
import { incomes, salaryRates } from "./schema";

// Las consultas no filtran por usuario porque RLS ya lo hace. `tx` solo se
// obtiene con withUser().

export function listSalaryRates(tx: Transaction) {
  return tx
    .select({
      id: salaryRates.id,
      monthlyAmount: salaryRates.monthlyAmount,
      effectiveFrom: salaryRates.effectiveFrom,
    })
    .from(salaryRates)
    .orderBy(salaryRates.effectiveFrom);
}

/** Cambia el salario desde una fecha. Repetir la fecha corrige su valor. */
export async function setSalary(
  tx: Transaction,
  rate: SalaryRate,
): Promise<void> {
  await tx
    .insert(salaryRates)
    .values(rate)
    .onConflictDoUpdate({
      target: [salaryRates.userId, salaryRates.effectiveFrom],
      set: { monthlyAmount: rate.monthlyAmount },
    });
}

export async function correctSalary(
  tx: Transaction,
  id: string,
  rate: SalaryRate,
): Promise<void> {
  await tx.update(salaryRates).set(rate).where(eq(salaryRates.id, id));
}

export async function deleteSalary(tx: Transaction, id: string): Promise<void> {
  await tx.delete(salaryRates).where(eq(salaryRates.id, id));
}

/** Meses con el salario ya guardado: un cambio de salario no los altera. */
export async function listSavedSalaryMonths(tx: Transaction): Promise<Month[]> {
  const rows = await tx
    .select({ month: incomes.month })
    .from(incomes)
    .where(eq(incomes.kind, "salary"));
  return rows.map((row) => row.month);
}

export function listIncomes(tx: Transaction, month: IsoDate) {
  return tx
    .select()
    .from(incomes)
    .where(eq(incomes.month, month))
    .orderBy(incomes.createdAt);
}
