# Spec 1: Base de datos y conexión

**Objetivo:** con dos comandos, tener la base local encendida y la app conectada; si algo falla, saber qué es antes de abrir una pantalla.

## Alcance

- Supabase local con Podman.
- Drizzle conectado, con su flujo de migraciones.
- Variables de entorno validadas.
- Comprobación al iniciar la app.

Fuera: las tablas del MER (spec 3), el login (spec 2) y producción (spec 8).

## Decisiones propuestas

1. **Migraciones:** Drizzle genera el SQL en `supabase/migrations/` y el CLI de Supabase lo aplica. Un solo historial.
2. **Usuario propio para la app:** se conecta con un rol `app_server` que no puede leer nada por sí mismo; solo puede actuar como el usuario con sesión. Si una consulta olvida indicar el usuario, falla en vez de mostrar datos ajenos. La contraseña no va en las migraciones, porque el repositorio es público.
3. **Data API de Supabase apagada:** las consultas van por Drizzle, así que no hace falta exponer las tablas por internet.
4. **Solo los servicios necesarios:** base de datos, login y Studio. Se excluyen almacenamiento, tiempo real, funciones y analítica, para ahorrar disco y memoria.
5. **Versión estable de Drizzle**, no la candidata a 1.0.

## Variables de entorno

Todas son secretas y se leen solo en el servidor.

| Variable | Para qué |
|---|---|
| `DATABASE_URL` | Conexión de Drizzle, con el rol `app_server` |
| `SUPABASE_URL` | Dirección del servicio de login |
| `SUPABASE_PUBLISHABLE_KEY` | Clave del servicio de login |

Supabase permite publicar las dos últimas, pero aquí no hace falta: el navegador nunca habla con Supabase desde nuestro código. La clave de administrador de Supabase (`sb_secret_...`) no se usa en la app.

`src/env.ts` es el único archivo que lee variables, y el build falla si se importa desde código del navegador.

`.env.example` va en Git, sin valores reales. `.env.local` nunca.

## Comprobación al iniciar

Se ejecuta en `src/instrumentation.ts`, antes de atender peticiones:

1. Las variables existen y tienen el formato correcto.
2. La base responde, con un límite de 5 segundos.
3. El rol de la app no puede saltarse la seguridad por usuario (RLS).
4. El servicio de login responde.

| Ambiente | Si algo falla |
|---|---|
| Desarrollo | La app no arranca y dice qué falló y cómo arreglarlo |
| Producción | Con variables inválidas no arranca. Si la base no responde, lo registra y sigue, para recuperarse sola |

`/api/health` responde solo si está bien o mal, sin detalles. Los mensajes nunca muestran claves ni la URL de conexión.

## Archivos

- `supabase/config.jsonc`, `supabase/migrations/`
- `drizzle.config.ts`
- `src/env.ts`, `src/env-schema.ts`
- `src/data/db.ts`, `src/data/schema.ts`
- `src/instrumentation.ts`, `src/data/startup.ts`, `src/data/check-connections.ts`
- `src/app/api/health/route.ts`
- `scripts/db-start.ts`, `scripts/check-bundle.ts`
- `tests/db/`
- `.env.example`

Comandos nuevos: `db:start`, `db:stop`, `db:reset`, `db:generate`, `db:migrate`, `test:db`. Studio queda en <http://127.0.0.1:54323>.

## Pasos

1. Encender Podman y Supabase local. Si no funciona, parar y decidir antes de seguir.
2. Variables de entorno y su validación.
3. Drizzle, rol de la app y primera migración.
4. Comprobación al iniciar y `/api/health`.

## Criterios de aceptación

- [x] `bun run db:start` y `bun run dev` dejan la app funcionando.
- [x] Con la base apagada, la app no arranca en desarrollo y el mensaje dice qué hacer.
- [x] Si falta una variable o está mal escrita, el mensaje la nombra sin mostrar su valor.
- [x] `bun run db:reset` recrea la base desde cero solo con las migraciones.
- [x] Una consulta sin usuario indicado es rechazada por la base.
- [x] `bun run build` funciona sin la base encendida.
- [x] Los archivos que recibe el navegador no contienen ninguna variable ni su valor, y un test lo comprueba.
- [x] No existe ninguna variable `NEXT_PUBLIC_`.
- [x] Tests, tipos y lint pasan.

## Riesgos

- **Podman en Windows:** Supabase lo admite, pero casi no documenta cómo configurarlo. Por eso es el primer paso. Alternativa: un proyecto de desarrollo en la nube.
- **Espacio en disco:** las imágenes pesan varios GB y quedan unos 20 GB libres.
