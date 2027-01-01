CREATE SCHEMA "app_private";
--> statement-breakpoint
CREATE TABLE "app_private"."allowed_emails" (
	"email" text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app_private"."allowed_emails" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "El servicio de login puede consultar la lista" ON "app_private"."allowed_emails" AS PERMISSIVE FOR SELECT TO "supabase_auth_admin" USING (true);
--> statement-breakpoint
GRANT USAGE ON SCHEMA "app_private" TO "supabase_auth_admin";
--> statement-breakpoint
GRANT SELECT ON "app_private"."allowed_emails" TO "supabase_auth_admin";
--> statement-breakpoint
-- Supabase la llama antes de crear cualquier usuario. La app reconoce el texto
-- `email_not_allowed` para mostrar su propio mensaje.
CREATE FUNCTION "app_private"."before_user_created"("event" jsonb) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = ''
AS $$
  SELECT CASE
    WHEN event->'user'->'app_metadata'->>'provider' = 'google'
      AND EXISTS (
        SELECT FROM app_private.allowed_emails
        WHERE email = lower(event->'user'->>'email')
      )
    THEN '{}'::jsonb
    ELSE '{"error": {"http_code": 403, "message": "email_not_allowed"}}'::jsonb
  END
$$;
--> statement-breakpoint
REVOKE EXECUTE ON FUNCTION "app_private"."before_user_created" FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION "app_private"."before_user_created" TO "supabase_auth_admin";
