import { isNotNull, type SQL, sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  bigint,
  check,
  date,
  foreignKey,
  index,
  pgEnum,
  pgPolicy,
  pgSchema,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import {
  authenticatedRole,
  authUid,
  authUsers,
  supabaseAuthAdminRole,
} from "drizzle-orm/supabase";

/** Datos internos: la app no tiene permiso para leer este esquema. */
export const appPrivate = pgSchema("app_private");

/** Correos que pueden registrarse. Se agregan con `bun run db:allow`. */
export const allowedEmails = appPrivate
  .table("allowed_emails", { email: text().primaryKey() }, () => [
    pgPolicy("El servicio de login puede consultar la lista", {
      for: "select",
      to: supabaseAuthAdminRole,
      using: sql`true`,
    }),
  ])
  .enableRLS();

// Las demás tablas siguen docs/mer.drawio. Cada una pertenece a un usuario y
// lleva la misma regla de seguridad.

const ownColumns = () => ({
  id: uuid().primaryKey().defaultRandom(),
  // Lo pone la base con el usuario de la sesión: no hay que enviarlo.
  userId: uuid("user_id")
    .notNull()
    .default(sql`auth.uid()`)
    .references(() => authUsers.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

const onlyOwner = (table: { userId: AnyPgColumn }) => {
  const isOwner = sql`${table.userId} = ${authUid}`;
  return pgPolicy("Solo el dueño", {
    for: "all",
    to: authenticatedRole,
    using: isOwner,
    withCheck: isOwner,
  });
};

const money = (name: string) => bigint(name, { mode: "number" });

const validMoney = (column: AnyPgColumn): SQL =>
  sql`${column} between 0 and 999999999999`;
const firstOfMonth = (column: AnyPgColumn): SQL =>
  sql`extract(day from ${column}) = 1`;
const notBlank = (column: AnyPgColumn): SQL => sql`btrim(${column}) <> ''`;

export const incomeKind = pgEnum("income_kind", ["salary", "extra"]);
export const incomeStatus = pgEnum("income_status", ["pending", "received"]);
export const entryStatus = pgEnum("entry_status", [
  "pending",
  "paid",
  "skipped",
]);
export const goalKind = pgEnum("goal_kind", ["debt", "saving", "purchase"]);
export const goalStatus = pgEnum("goal_status", [
  "active",
  "done",
  "cancelled",
]);

/** Salario mensual desde una fecha. */
export const salaryRates = pgTable(
  "salary_rates",
  {
    ...ownColumns(),
    monthlyAmount: money("monthly_amount").notNull(),
    effectiveFrom: date("effective_from").notNull(),
  },
  (t) => [
    unique("salary_rates_one_per_date").on(t.userId, t.effectiveFrom),
    check("salary_rates_amount_valid", validMoney(t.monthlyAmount)),
    onlyOwner(t),
  ],
);

/** Ingresos. El salario solo se guarda cuando se recibe o se corrige. */
export const incomes = pgTable(
  "incomes",
  {
    ...ownColumns(),
    month: date().notNull(),
    kind: incomeKind().notNull(),
    name: text().notNull(),
    plannedAmount: money("planned_amount").notNull(),
    actualAmount: money("actual_amount"),
    status: incomeStatus().notNull().default("pending"),
    receivedOn: date("received_on"),
  },
  (t) => [
    index("incomes_user_month").on(t.userId, t.month),
    uniqueIndex("incomes_one_salary_per_month")
      .on(t.userId, t.month)
      .where(sql`${t.kind} = 'salary'`),
    check("incomes_month_valid", firstOfMonth(t.month)),
    check("incomes_name_valid", notBlank(t.name)),
    check("incomes_planned_valid", validMoney(t.plannedAmount)),
    check("incomes_actual_valid", validMoney(t.actualAmount)),
    check(
      "incomes_received_has_amount",
      sql`num_nonnulls(${t.actualAmount}, ${t.receivedOn})
        = case when ${t.status} = 'received' then 2 else 0 end`,
    ),
    onlyOwner(t),
  ],
);

/** Gastos que se repiten cada mes. Su valor está en `recurring_amounts`. */
export const recurringExpenses = pgTable(
  "recurring_expenses",
  {
    ...ownColumns(),
    name: text().notNull(),
    groupName: text("group_name"),
    startsOn: date("starts_on").notNull(),
    endsOn: date("ends_on"),
  },
  (t) => [
    index("recurring_expenses_user").on(t.userId),
    // Permite que otras tablas apunten a (id, usuario).
    unique("recurring_expenses_id_user").on(t.id, t.userId),
    check("recurring_expenses_name_valid", notBlank(t.name)),
    check("recurring_expenses_group_valid", notBlank(t.groupName)),
    check("recurring_expenses_dates_valid", sql`${t.endsOn} >= ${t.startsOn}`),
    onlyOwner(t),
  ],
);

/** Valor de un gasto fijo desde una fecha. */
export const recurringAmounts = pgTable(
  "recurring_amounts",
  {
    ...ownColumns(),
    recurringExpenseId: uuid("recurring_expense_id").notNull(),
    amount: money("amount").notNull(),
    effectiveFrom: date("effective_from").notNull(),
  },
  (t) => [
    index("recurring_amounts_user").on(t.userId),
    unique("recurring_amounts_one_per_date").on(
      t.recurringExpenseId,
      t.effectiveFrom,
    ),
    foreignKey({
      name: "recurring_amounts_expense_fk",
      columns: [t.recurringExpenseId, t.userId],
      foreignColumns: [recurringExpenses.id, recurringExpenses.userId],
    }).onDelete("cascade"),
    check("recurring_amounts_amount_valid", validMoney(t.amount)),
    onlyOwner(t),
  ],
);

/** Deudas, ahorros y compras. Sus abonos son filas de `entries`. */
export const goals = pgTable(
  "goals",
  {
    ...ownColumns(),
    kind: goalKind().notNull(),
    name: text().notNull(),
    targetAmount: money("target_amount").notNull(),
    status: goalStatus().notNull().default("active"),
  },
  (t) => [
    index("goals_user").on(t.userId),
    unique("goals_id_user").on(t.id, t.userId),
    check("goals_name_valid", notBlank(t.name)),
    check(
      "goals_target_valid",
      sql`${t.targetAmount} > 0 and ${validMoney(t.targetAmount)}`,
    ),
    onlyOwner(t),
  ],
);

/**
 * Gastos y abonos de un mes. Un gasto fijo solo se guarda aquí cuando se paga,
 * se cambia o se omite ese mes; mientras tanto, se calcula.
 */
export const entries = pgTable(
  "entries",
  {
    ...ownColumns(),
    goalId: uuid("goal_id"),
    recurringExpenseId: uuid("recurring_expense_id"),
    month: date().notNull(),
    name: text().notNull(),
    plannedAmount: money("planned_amount").notNull(),
    actualAmount: money("actual_amount"),
    status: entryStatus().notNull().default("pending"),
    dueOn: date("due_on"),
    paidOn: date("paid_on"),
  },
  (t) => [
    index("entries_user_month").on(t.userId, t.month),
    index("entries_goal").on(t.goalId),
    uniqueIndex("entries_one_per_recurring_and_month")
      .on(t.recurringExpenseId, t.month)
      .where(isNotNull(t.recurringExpenseId)),
    // Sin borrado en cadena: lo que tiene pagos no se puede borrar.
    foreignKey({
      name: "entries_goal_fk",
      columns: [t.goalId, t.userId],
      foreignColumns: [goals.id, goals.userId],
    }),
    foreignKey({
      name: "entries_recurring_expense_fk",
      columns: [t.recurringExpenseId, t.userId],
      foreignColumns: [recurringExpenses.id, recurringExpenses.userId],
    }),
    check(
      "entries_one_origin",
      sql`num_nonnulls(${t.goalId}, ${t.recurringExpenseId}) <= 1`,
    ),
    check("entries_month_valid", firstOfMonth(t.month)),
    check("entries_name_valid", notBlank(t.name)),
    check("entries_planned_valid", validMoney(t.plannedAmount)),
    check("entries_actual_valid", validMoney(t.actualAmount)),
    check(
      "entries_paid_has_amount",
      sql`num_nonnulls(${t.actualAmount}, ${t.paidOn})
        = case when ${t.status} = 'paid' then 2 else 0 end`,
    ),
    check(
      "entries_only_recurring_is_skipped",
      sql`${t.status} <> 'skipped' or ${t.recurringExpenseId} is not null`,
    ),
    onlyOwner(t),
  ],
);
