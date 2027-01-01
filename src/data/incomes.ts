import { eq } from "drizzle-orm";
import type { IsoDate, Month } from "@/domain/dates";
import type { Money } from "@/domain/money";
import type { Transaction } from "./run-as-user";
import { incomes, salaryRates } from "./schema";

// Las consultas no filtran por usuario porque RLS ya lo hace. `tx` solo se
// obtiene con withUser().

export function listSalaryRates(tx: Transaction) {
  return tx.select().from(salaryRates).orderBy(salaryRates.effectiveFrom);
}

/** Cambia el salario desde una fecha. Repetir la fecha corrige su valor. */
export async function setSalary(
  tx: Transaction,
  salary: { monthlyAmount: Money; effectiveFrom: IsoDate },
): Promise<void> {
  await tx
    .insert(salaryRates)
    .values(salary)
    .onConflictDoUpdate({
      target: [salaryRates.userId, salaryRates.effectiveFrom],
      set: { monthlyAmount: salary.monthlyAmount },
    });
}

export function listIncomes(tx: Transaction, month: Month) {
  return tx
    .select()
    .from(incomes)
    .where(eq(incomes.month, month))
    .orderBy(incomes.createdAt);
}
