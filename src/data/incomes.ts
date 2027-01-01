import { and, between, eq, getTableColumns, ne, sql } from "drizzle-orm";
import type { IsoDate, Month } from "@/domain/dates";
import type { Money } from "@/domain/money";
import type { Income } from "@/domain/month-view";
import { type SalaryRate, salaryForMonth } from "@/domain/salary";
import type { Payment } from "./entries";
import type { Transaction } from "./run-as-user";
import { incomes, salaryRates } from "./schema";

const { userId: _, createdAt: __, ...columns } = getTableColumns(incomes);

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

/** Ingresos guardados entre dos meses, ambos incluidos. */
export function listIncomes(
  tx: Transaction,
  from: Month,
  to: Month,
): Promise<Income[]> {
  return tx
    .select(columns)
    .from(incomes)
    .where(between(incomes.month, from, to))
    .orderBy(incomes.createdAt);
}

/** Un ingreso extra, ya recibido o pendiente. */
export async function createIncome(
  tx: Transaction,
  income: {
    month: Month;
    name: string;
    amount: Money;
    receivedOn: IsoDate | null;
  },
): Promise<void> {
  const { amount, receivedOn, ...rest } = income;
  await tx.insert(incomes).values({
    ...rest,
    kind: "extra",
    plannedAmount: amount,
    ...(receivedOn && { status: "received", actualAmount: amount, receivedOn }),
  });
}

/** Devuelve `false` si ya estaba recibido. */
export async function receiveIncome(
  tx: Transaction,
  income: Income,
  { amount, on }: Payment,
): Promise<boolean> {
  const id = income.id ?? (await saveSalary(tx, income));
  const updated = await tx
    .update(incomes)
    .set({ status: "received", actualAmount: amount, receivedOn: on })
    .where(and(eq(incomes.id, id), ne(incomes.status, "received")))
    .returning({ id: incomes.id });
  return updated.length > 0;
}

/** Deja pendiente un ingreso recibido, como estaba antes. */
export async function undoIncome(
  tx: Transaction,
  income: Income,
): Promise<void> {
  if (!income.id) return;
  if (income.kind === "salary") {
    const planned = salaryForMonth(await listSalaryRates(tx), income.month);
    // Sin cambios propios: vuelve a calcularse con los salarios registrados.
    if (planned === income.plannedAmount) return deleteIncome(tx, income);
  }
  await tx
    .update(incomes)
    .set({ status: "pending", actualAmount: null, receivedOn: null })
    .where(eq(incomes.id, income.id));
}

/** Cambia el salario solo en un mes que aún no se ha recibido. */
export async function setSalaryForMonth(
  tx: Transaction,
  income: Income,
  amount: Money,
): Promise<void> {
  const isPending = eq(incomes.status, "pending");
  const calculated = salaryForMonth(await listSalaryRates(tx), income.month);
  if (calculated === amount) {
    if (!income.id) return;
    await tx.delete(incomes).where(and(eq(incomes.id, income.id), isPending));
    return;
  }
  const id = income.id ?? (await saveSalary(tx, income));
  await tx
    .update(incomes)
    .set({ plannedAmount: amount })
    .where(and(eq(incomes.id, id), isPending));
}

/** Cambia el salario desde el día 1 de un mes en adelante. */
export async function setSalaryFrom(
  tx: Transaction,
  income: Income,
  amount: Money,
): Promise<void> {
  await setSalary(tx, { monthlyAmount: amount, effectiveFrom: income.month });
  await setSalaryForMonth(tx, income, amount);
}

export async function correctReceived(
  tx: Transaction,
  income: Income,
  { amount, on, name = income.name }: Payment & { name?: string },
): Promise<void> {
  if (!income.id) return;
  await tx
    .update(incomes)
    .set({ name, actualAmount: amount, receivedOn: on })
    .where(and(eq(incomes.id, income.id), eq(incomes.status, "received")));
}

/** Corrige un ingreso extra que sigue pendiente. */
export async function correctExpected(
  tx: Transaction,
  income: Income,
  changes: { name: string; amount: Money },
): Promise<void> {
  if (!income.id) return;
  await tx
    .update(incomes)
    .set({ name: changes.name, plannedAmount: changes.amount })
    .where(and(eq(incomes.id, income.id), eq(incomes.status, "pending")));
}

export async function deleteIncome(
  tx: Transaction,
  income: Income,
): Promise<void> {
  if (income.id) await tx.delete(incomes).where(eq(incomes.id, income.id));
}

/** Guarda el salario calculado. Si ya estaba guardado, usa ese registro. */
async function saveSalary(tx: Transaction, income: Income): Promise<string> {
  const { month, name, plannedAmount } = income;
  const isSalary = sql`${incomes.kind} = 'salary'`;
  await tx
    .insert(incomes)
    .values({ month, name, plannedAmount, kind: "salary" })
    .onConflictDoNothing({
      target: [incomes.userId, incomes.month],
      where: isSalary,
    });
  const [{ id }] = await tx
    .select({ id: incomes.id })
    .from(incomes)
    .where(and(eq(incomes.month, month), isSalary));
  return id;
}
