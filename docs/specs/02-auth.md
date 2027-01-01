# Spec 2: Login con Google

**Objetivo:** entrar con la cuenta de Google autorizada, seguir conectado y que nadie más pueda registrarse.

**Depende de:** spec 1.

## Alcance

- Página `/login` con un solo botón: "Continuar con Google".
- Sesión que se mantiene entre visitas, y botón para salir.
- Páginas privadas protegidas.
- Registro limitado a una lista de correos.

Fuera: contraseñas, otros proveedores, perfil editable y configuración de producción.

## Flujo

1. Sin sesión, cualquier página privada lleva a `/login`. Con sesión, `/login` se puede abrir sin que cambie nada.
2. El botón llama al servidor, que prepara el login y lleva a Google. Google vuelve a Supabase.
3. Supabase comprueba que el correo esté autorizado y regresa a `/auth/callback`.
4. La app crea la sesión en cookies y lleva a la página que se quería abrir.
5. Si algo falla (se cancela, correo no autorizado, enlace vencido), vuelve a `/login` con un mensaje claro. Si el correo no está autorizado, además se cierra la sesión que hubiera en ese navegador.

## Decisiones

1. **Lista de correos en la base:** una función rechaza el registro de cualquier correo que no esté en la lista. El correo no se escribe en el código; se agrega con `bun run db:allow <correo>`. La función también rechaza cualquier registro que no venga de Google.
2. **Doble protección:** `src/proxy.ts` renueva la sesión y redirige; además, cada consulta y acción del servidor vuelve a comprobar el usuario.
3. **Identidad con `getClaims()`**, que valida la sesión. `getSession()` no es de fiar en el servidor.
4. **Usuario en la base:** `withUser()` ejecuta las consultas de Drizzle dentro de una transacción con el usuario de la sesión, para que RLS se aplique.
5. **Usuario de prueba con contraseña, solo en local:** Google no se puede automatizar, y hace falta para probar las pantallas. En producción solo existe Google.
6. **Todo el login ocurre en el servidor.** No hay cliente de Supabase en el navegador, así que ninguna variable se publica y las cookies de sesión son `httpOnly`: el código de la página no puede leerlas.
7. **Siempre `http://localhost:3000`** en desarrollo. Mezclarlo con `127.0.0.1` pierde la sesión.

## Qué debe hacer el usuario en Google Cloud

Con la cuenta personal, en <https://console.cloud.google.com>:

1. Crear un proyecto.
2. Configurar la pantalla de consentimiento: tipo externo, en modo de prueba, con el correo propio como usuario de prueba.
3. Permisos: `openid`, correo y perfil. Ninguno más.
4. Crear un cliente OAuth de tipo aplicación web:
   - Origen autorizado: `http://localhost:3000`
   - Redirección autorizada: `http://127.0.0.1:54321/auth/v1/callback`
5. Copiar el ID y el secreto del cliente a `supabase/.env`, sin pegarlos en el chat. Git ignora ese archivo.

- `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID`
- `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_SECRET`

Las dos se guardan como secretas. Las lee Supabase local, no la app.

6. Reiniciar Supabase para que las lea: `bun run db:stop` y `bun run db:start`.

### Prueba real

1. Con `bun run dev`, entrar con Google **antes** de autorizar el correo: debe decir que la cuenta no tiene acceso.
2. `bun run db:allow <correo>` y volver a entrar: debe funcionar.

`bun run db:reset` borra los usuarios, pero conserva la lista. Después basta con salir y volver a entrar.

## Qué se ve de todas formas

El login con Google funciona con redirecciones, así que durante ese paso la barra de direcciones muestra el ID de cliente de Google y la dirección del proyecto de Supabase. No se puede evitar y no da acceso a nada: el secreto de Google y las claves nunca salen del servidor.

## Archivos

- `src/proxy.ts`
- `src/data/supabase.ts` (cliente, solo de servidor)
- `src/data/auth.ts` (usuario actual), `src/data/with-user.ts` y `src/data/run-as-user.ts`
- `src/app/login/` y `src/app/auth/` (ir a Google, regreso, salir y usuario de prueba)
- `src/lib/safe-path.ts`
- `supabase/config.jsonc` y una migración con la lista de correos

## Pasos

1. Cliente de Supabase, `proxy.ts` y protección de páginas, con el usuario de prueba.
2. `withUser()` y sus tests.
3. Lista de correos autorizados.
4. Página de login y regreso de Google.
5. Prueba real con la cuenta de Google.

## Criterios de aceptación

- [x] El correo autorizado entra con Google y sigue dentro al recargar.
- [x] Otro correo no puede entrar, ve un mensaje claro y no queda registrado.
- [x] Sin sesión, una página privada lleva a `/login`, y al entrar vuelve a ella.
- [x] La redirección final solo acepta rutas de la propia app.
- [x] Las cookies de sesión son `httpOnly`, y `secure` en producción.
- [x] Al salir, volver atrás no muestra datos.
- [x] Una consulta con `withUser()` corre con el usuario correcto, y sin sesión falla.
- [x] La página se ve bien en celular y PC.
- [x] Tests, tipos y lint pasan.

## Riesgos

- **Probar desde el celular real:** Google no acepta direcciones de red local, así que el login en el celular se prueba cuando la app esté publicada. Antes se revisa en tamaño de celular desde el PC.
