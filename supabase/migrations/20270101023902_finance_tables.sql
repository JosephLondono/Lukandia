-- Supabase da por defecto todos los permisos a los usuarios, incluido TRUNCATE,
-- que se salta RLS. Aquí cada tabla recibe solo los que necesita.
ALTER DEFAULT PRIVILEGES IN SCHEMA "public" REVOKE ALL ON TABLES FROM "anon", "authenticated";
--> statement-breakpoint
CREATE TYPE "public"."entry_status" AS ENUM('pending', 'paid', 'skipped');--> statement-breakpoint
CREATE TYPE "public"."goal_kind" AS ENUM('debt', 'saving', 'purchase');--> statement-breakpoint
CREATE TYPE "public"."goal_status" AS ENUM('active', 'done', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."income_kind" AS ENUM('salary', 'extra');--> statement-breakpoint
CREATE TYPE "public"."income_status" AS ENUM('pending', 'received');--> statement-breakpoint
CREATE TABLE "entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"goal_id" uuid,
	"recurring_expense_id" uuid,
	"month" date NOT NULL,
	"name" text NOT NULL,
	"planned_amount" bigint NOT NULL,
	"actual_amount" bigint,
	"status" "entry_status" DEFAULT 'pending' NOT NULL,
	"due_on" date,
	"paid_on" date,
	CONSTRAINT "entries_one_origin" CHECK (num_nonnulls("entries"."goal_id", "entries"."recurring_expense_id") <= 1),
	CONSTRAINT "entries_month_valid" CHECK (extract(day from "entries"."month") = 1),
	CONSTRAINT "entries_name_valid" CHECK (btrim("entries"."name") <> ''),
	CONSTRAINT "entries_planned_valid" CHECK ("entries"."planned_amount" between 0 and 999999999999),
	CONSTRAINT "entries_actual_valid" CHECK ("entries"."actual_amount" between 0 and 999999999999),
	CONSTRAINT "entries_paid_has_amount" CHECK (num_nonnulls("entries"."actual_amount", "entries"."paid_on")
        = case when "entries"."status" = 'paid' then 2 else 0 end),
	CONSTRAINT "entries_only_recurring_is_skipped" CHECK ("entries"."status" <> 'skipped' or "entries"."recurring_expense_id" is not null)
);
--> statement-breakpoint
ALTER TABLE "entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"kind" "goal_kind" NOT NULL,
	"name" text NOT NULL,
	"target_amount" bigint NOT NULL,
	"status" "goal_status" DEFAULT 'active' NOT NULL,
	CONSTRAINT "goals_id_user" UNIQUE("id","user_id"),
	CONSTRAINT "goals_name_valid" CHECK (btrim("goals"."name") <> ''),
	CONSTRAINT "goals_target_valid" CHECK ("goals"."target_amount" > 0 and "goals"."target_amount" between 0 and 999999999999)
);
--> statement-breakpoint
ALTER TABLE "goals" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "incomes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"month" date NOT NULL,
	"kind" "income_kind" NOT NULL,
	"name" text NOT NULL,
	"planned_amount" bigint NOT NULL,
	"actual_amount" bigint,
	"status" "income_status" DEFAULT 'pending' NOT NULL,
	"received_on" date,
	CONSTRAINT "incomes_month_valid" CHECK (extract(day from "incomes"."month") = 1),
	CONSTRAINT "incomes_name_valid" CHECK (btrim("incomes"."name") <> ''),
	CONSTRAINT "incomes_planned_valid" CHECK ("incomes"."planned_amount" between 0 and 999999999999),
	CONSTRAINT "incomes_actual_valid" CHECK ("incomes"."actual_amount" between 0 and 999999999999),
	CONSTRAINT "incomes_received_has_amount" CHECK (num_nonnulls("incomes"."actual_amount", "incomes"."received_on")
        = case when "incomes"."status" = 'received' then 2 else 0 end)
);
--> statement-breakpoint
ALTER TABLE "incomes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recurring_amounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"recurring_expense_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"effective_from" date NOT NULL,
	CONSTRAINT "recurring_amounts_one_per_date" UNIQUE("recurring_expense_id","effective_from"),
	CONSTRAINT "recurring_amounts_amount_valid" CHECK ("recurring_amounts"."amount" between 0 and 999999999999)
);
--> statement-breakpoint
ALTER TABLE "recurring_amounts" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "recurring_expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"name" text NOT NULL,
	"group_name" text,
	"starts_on" date NOT NULL,
	"ends_on" date,
	CONSTRAINT "recurring_expenses_id_user" UNIQUE("id","user_id"),
	CONSTRAINT "recurring_expenses_name_valid" CHECK (btrim("recurring_expenses"."name") <> ''),
	CONSTRAINT "recurring_expenses_group_valid" CHECK (btrim("recurring_expenses"."group_name") <> ''),
	CONSTRAINT "recurring_expenses_dates_valid" CHECK ("recurring_expenses"."ends_on" >= "recurring_expenses"."starts_on")
);
--> statement-breakpoint
ALTER TABLE "recurring_expenses" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "salary_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid DEFAULT auth.uid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"monthly_amount" bigint NOT NULL,
	"effective_from" date NOT NULL,
	CONSTRAINT "salary_rates_one_per_date" UNIQUE("user_id","effective_from"),
	CONSTRAINT "salary_rates_amount_valid" CHECK ("salary_rates"."monthly_amount" between 0 and 999999999999)
);
--> statement-breakpoint
ALTER TABLE "salary_rates" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_goal_fk" FOREIGN KEY ("goal_id","user_id") REFERENCES "public"."goals"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entries" ADD CONSTRAINT "entries_recurring_expense_fk" FOREIGN KEY ("recurring_expense_id","user_id") REFERENCES "public"."recurring_expenses"("id","user_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "incomes" ADD CONSTRAINT "incomes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_amounts" ADD CONSTRAINT "recurring_amounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_amounts" ADD CONSTRAINT "recurring_amounts_expense_fk" FOREIGN KEY ("recurring_expense_id","user_id") REFERENCES "public"."recurring_expenses"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recurring_expenses" ADD CONSTRAINT "recurring_expenses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "salary_rates" ADD CONSTRAINT "salary_rates_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "entries_user_month" ON "entries" USING btree ("user_id","month");--> statement-breakpoint
CREATE INDEX "entries_goal" ON "entries" USING btree ("goal_id");--> statement-breakpoint
CREATE UNIQUE INDEX "entries_one_per_recurring_and_month" ON "entries" USING btree ("recurring_expense_id","month") WHERE "entries"."recurring_expense_id" is not null;--> statement-breakpoint
CREATE INDEX "goals_user" ON "goals" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "incomes_user_month" ON "incomes" USING btree ("user_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "incomes_one_salary_per_month" ON "incomes" USING btree ("user_id","month") WHERE "incomes"."kind" = 'salary';--> statement-breakpoint
CREATE INDEX "recurring_amounts_user" ON "recurring_amounts" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "recurring_expenses_user" ON "recurring_expenses" USING btree ("user_id");--> statement-breakpoint
CREATE POLICY "Solo el dueño" ON "entries" AS PERMISSIVE FOR ALL TO "authenticated" USING ("entries"."user_id" = (select auth.uid())) WITH CHECK ("entries"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "Solo el dueño" ON "goals" AS PERMISSIVE FOR ALL TO "authenticated" USING ("goals"."user_id" = (select auth.uid())) WITH CHECK ("goals"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "Solo el dueño" ON "incomes" AS PERMISSIVE FOR ALL TO "authenticated" USING ("incomes"."user_id" = (select auth.uid())) WITH CHECK ("incomes"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "Solo el dueño" ON "recurring_amounts" AS PERMISSIVE FOR ALL TO "authenticated" USING ("recurring_amounts"."user_id" = (select auth.uid())) WITH CHECK ("recurring_amounts"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "Solo el dueño" ON "recurring_expenses" AS PERMISSIVE FOR ALL TO "authenticated" USING ("recurring_expenses"."user_id" = (select auth.uid())) WITH CHECK ("recurring_expenses"."user_id" = (select auth.uid()));--> statement-breakpoint
CREATE POLICY "Solo el dueño" ON "salary_rates" AS PERMISSIVE FOR ALL TO "authenticated" USING ("salary_rates"."user_id" = (select auth.uid())) WITH CHECK ("salary_rates"."user_id" = (select auth.uid()));
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON
  "salary_rates", "incomes", "recurring_expenses", "recurring_amounts", "goals", "entries"
TO "authenticated";
