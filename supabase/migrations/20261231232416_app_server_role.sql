-- Rol con el que se conecta la app. No tiene permisos propios sobre los datos:
-- solo puede actuar como `authenticated`, donde RLS siempre se aplica.
-- La contraseña no va aquí, porque el repositorio es público.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_server') THEN
    CREATE ROLE app_server;
  END IF;
END
$$;
--> statement-breakpoint
ALTER ROLE app_server WITH LOGIN NOINHERIT NOCREATEDB NOCREATEROLE;
--> statement-breakpoint
GRANT authenticated TO app_server;
