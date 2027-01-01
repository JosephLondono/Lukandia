/** El dueño de los datos de supabase/demo-data.sql. */
export const USER = "00000000-0000-4000-8000-000000000001";

// Lo que Supabase ya trae y nuestras migraciones esperan encontrar.
export const SUPABASE = `
  create role anon;
  create role authenticated;
  create role service_role;
  create role supabase_auth_admin;
  create schema auth;
  grant usage on schema auth to authenticated;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as $$
    select (current_setting('request.jwt.claims', true)::jsonb ->> 'sub')::uuid
  $$;
  insert into auth.users values ('${USER}');
`;
