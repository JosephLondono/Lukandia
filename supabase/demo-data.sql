-- Datos inventados, para el usuario de prueba local y para la demo. Las fechas parten del mes actual,
-- para que siempre haya meses pasados y futuros.
DO $$
DECLARE
  owner uuid := '00000000-0000-4000-8000-000000000001';
  this_month date := date_trunc('month', now() AT TIME ZONE 'America/Bogota')::date;
  first_month date := (this_month - interval '5 months')::date;
  last_month date := (this_month - interval '1 month')::date;
  loan uuid := gen_random_uuid();
  trip uuid := gen_random_uuid();
  phone uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.salary_rates (user_id, monthly_amount, effective_from) VALUES
    (owner, 3000000, first_month),
    (owner, 3300000, last_month + 15);

  CREATE TEMP TABLE fixed ON COMMIT DROP AS
  SELECT gen_random_uuid() AS id, * FROM (VALUES
    ('Arriendo', NULL, 900000),
    ('Internet', 'Servicios', 80000),
    ('Energía', 'Servicios', 110000),
    ('Música', 'Suscripciones', 17000),
    ('Gimnasio', NULL, 75000)
  ) AS v (name, group_name, amount);

  INSERT INTO public.recurring_expenses (id, user_id, name, group_name, starts_on)
  SELECT id, owner, name, group_name, first_month FROM fixed;
  INSERT INTO public.recurring_amounts
    (user_id, recurring_expense_id, amount, effective_from)
  SELECT owner, id, amount, first_month FROM fixed
  UNION ALL
  -- Internet sube este mes: los anteriores ya están pagados y no cambian.
  SELECT owner, id, 90000, this_month FROM fixed WHERE name = 'Internet';

  -- Meses anteriores: salario recibido y gastos fijos pagados.
  INSERT INTO public.incomes
    (user_id, month, kind, name, planned_amount, actual_amount, status, received_on)
  SELECT owner, m, 'salary', 'Salario', amount, amount, 'received', m + 27
  FROM (
    SELECT m::date AS m,
           -- El mes pasado tuvo 15 días de cada salario.
           CASE WHEN m = last_month THEN 3150000 ELSE 3000000 END AS amount
    FROM generate_series(first_month, last_month, interval '1 month') AS m
  ) AS months;
  INSERT INTO public.entries
    (user_id, recurring_expense_id, month, name, planned_amount, actual_amount, status, paid_on)
  SELECT owner, id, m, name, amount, amount, 'paid', m::date + 4
  FROM fixed, generate_series(first_month, last_month, interval '1 month') AS m
  WHERE NOT (name = 'Gimnasio' AND m = last_month);
  INSERT INTO public.entries
    (user_id, recurring_expense_id, month, name, planned_amount, status)
  SELECT owner, id, last_month, name, amount, 'skipped'
  FROM fixed WHERE name = 'Gimnasio';

  -- Este mes: un ingreso extra y gastos sueltos.
  INSERT INTO public.incomes
    (user_id, month, kind, name, planned_amount, actual_amount, status, received_on)
  VALUES (owner, this_month, 'extra', 'Venta de bicicleta', 250000, 250000, 'received', this_month);
  INSERT INTO public.entries
    (user_id, month, name, planned_amount, actual_amount, status, due_on, paid_on)
  VALUES
    (owner, this_month, 'Mercado', 400000, 385000, 'paid', NULL, this_month),
    (owner, this_month, 'Regalo de cumpleaños', 90000, NULL, 'pending', this_month + 19, NULL);

  -- Metas: una deuda a medias, un ahorro y una compra futura.
  INSERT INTO public.goals (id, user_id, kind, name, target_amount) VALUES
    (loan, owner, 'debt', 'Préstamo', 1200000),
    (trip, owner, 'saving', 'Viaje', 900000),
    (phone, owner, 'purchase', 'Celular', 2000000);
  INSERT INTO public.entries
    (user_id, goal_id, month, name, planned_amount, actual_amount, status, paid_on)
  SELECT owner, loan, m, 'Préstamo', 200000,
         CASE WHEN m < this_month THEN 200000 END,
         CASE WHEN m < this_month THEN 'paid' ELSE 'pending' END::public.entry_status,
         CASE WHEN m < this_month THEN m::date + 9 END
  FROM generate_series(this_month - interval '2 months', this_month + interval '3 months', interval '1 month') AS m;
  INSERT INTO public.entries (user_id, goal_id, month, name, planned_amount)
  SELECT owner, trip, m, 'Viaje', 300000
  FROM generate_series(this_month, this_month + interval '2 months', interval '1 month') AS m
  UNION ALL
  SELECT owner, phone, m, 'Celular', 1000000
  FROM generate_series(this_month + interval '1 month', this_month + interval '2 months', interval '1 month') AS m;
END
$$;
