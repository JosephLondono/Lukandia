-- Solo para la base local. Nunca se ejecuta en producción.
ALTER ROLE app_server WITH PASSWORD 'app_server_local';

-- Usuario de prueba con contraseña, porque Google no se puede automatizar.
WITH new_user AS (
  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new
  ) VALUES (
    '00000000-0000-0000-0000-000000000000',
    '00000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated', 'prueba@lukandia.test',
    extensions.crypt('prueba-local', extensions.gen_salt('bf')), now(),
    '{"provider": "email", "providers": ["email"]}', '{}', now(), now(),
    '', '', '', ''
  )
  RETURNING id, email
)
INSERT INTO auth.identities (
  user_id, provider_id, provider, identity_data, created_at, updated_at
)
SELECT
  id, id::text, 'email',
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
  now(), now()
FROM new_user;
