# Lukandia

App web de finanzas personales: la modernización de un archivo de Excel. Uso personal al inicio, pensada para PC y celular (PWA).

@AGENTS.md

## Comandos

Usar siempre Bun, nunca npm, pnpm ni yarn.

- `bun run dev`: servidor de desarrollo
- `bun run test`: tests de `src/` y `scripts/`, no necesitan la base
- `bun run test:db`: tests contra la base local
- `bun run db:start` / `db:stop`: enciende o apaga Supabase local. Panel en <http://127.0.0.1:54323>
- `bun run db:generate --name <nombre>`: crea la migración. `db:migrate` la aplica y `db:reset` recrea la base con datos inventados (conserva los correos autorizados)
- `bun run db:allow <correo>`: autoriza un correo para entrar con Google en la base local
- `bun run db:backup`: copia de producción en `private/copias/` (la ejecuta el usuario). `db:restore <archivo>` la carga en la base local y la comprueba
- `bun run typecheck`: tipos
- `bun run lint`: Biome (lint y formato)
- `bun run format`: aplicar formato
- `bun run build`: build de producción; falla si una variable llega al navegador

## Stack

- En uso: Next.js (App Router), React, TypeScript estricto, Tailwind, Biome, Bun, Supabase (PostgreSQL y login con Google), Drizzle, Zod.
- Decidido, se agrega cuando haga falta: shadcn/ui, Recharts, Vercel.
- Un solo proyecto: front y back juntos en Next.js. No separar en servicios ni monorepo.

## Estructura

- `src/app/`: pantallas y rutas
- `src/app/(app)/`: páginas privadas
- `src/app/demo/`: las mismas pantallas con datos inventados, en el navegador (PGlite). No toca la base ni la sesión
- `src/commands/`: todo lo que se guarda. Cada comando valida con `inputs.ts` y no sabe si corre en el servidor (`runCommand`) o en la demo. No importar ahí nada `server-only`
- `src/components/`: interfaz compartida. Cada página usa `Page`, y los enlaces internos, `Link` de `app-context.tsx`. Los formularios van en `Sheet` con `ActionForm`; los montos, con `MoneyField`
- `src/domain/`: reglas y cálculos de finanzas. TypeScript puro: no importa Next.js, React ni Supabase
- `src/data/`: acceso a datos (Drizzle) y sesión. Las páginas privadas usan `requireUser()` y toda consulta pasa por `withUser()`
- `src/lib/`: utilidades sin relación con finanzas
- `docs/mer.drawio`: modelo de datos. Actualizarlo cuando cambien las tablas

Las carpetas se crean cuando se necesiten.

## Reglas de negocio

- Dinero: nunca decimales flotantes. Enteros en la unidad mínima de la moneda, o `numeric` en PostgreSQL.
- Todo cálculo de `src/domain/` lleva tests, junto al archivo (`balance.ts`, `balance.test.ts`).
- Todo registro pertenece a un usuario, y cada tabla de Supabase lleva RLS, su regla de dueño y solo los permisos necesarios.
- SDK de Supabase solo para login y sesión; las consultas van con Drizzle, siempre en el servidor. Drizzle se conecta directo a la base: cada consulta corre en una transacción con el rol y el usuario de la sesión, para que RLS se aplique.

## Ambientes

- **Dev:** Supabase local con el CLI y Podman (no Docker). Solo datos inventados.
- **Prod:** un proyecto de Supabase en la nube, con los datos reales. No hay QA.
- Las tablas se definen en Drizzle y cambian solo con las migraciones que genera en `supabase/migrations/`, nunca a mano en el panel. Primero en dev; en prod las aplica la integración de Supabase con GitHub al llegar a `main`. Una migración ya fusionada no se edita: se crea otra.
- Claude trabaja solo contra dev. No conectar el MCP ni el CLI a prod sin que el usuario lo pida.
- Claves de dev en `.env.local`; las de prod, solo en Vercel.

## Privacidad

El repositorio es público.

- Solo datos inventados en código, tests, capturas y documentación. Nunca montos, cuentas ni nombres del Excel real.
- El Excel es una fuente temporal: se pone en `private/` (ignorada por Git), se extraen de él reglas, fórmulas y estructura de tablas, y después el usuario lo borra. La app no lo lee ni depende de él.
- Lo extraído se documenta sin valores reales: ni montos, ni nombres de cuentas, bancos o personas.
- Cualquier otro archivo personal también va en `private/`.
- Claves solo en `.env.local` y, las de Google para Supabase local, en `supabase/.env`.
- Todas las variables son secretas y se leen solo en el servidor. No usar `NEXT_PUBLIC_` sin aprobación del usuario.

## Forma de trabajo

- Por specs, en `docs/specs/`. No construir una parte hasta que el usuario apruebe su spec, y actualizar su estado en `docs/specs/README.md`.
- Interfaz en español; código (variables, funciones, archivos) en inglés.
- Mensajes de commit en español, con Conventional Commits (`feat:`, `fix:`, `chore:`).
- Una funcionalidad a la vez. Revisar los cambios de interfaz en tamaño de PC y de celular.

## Git

- Flujo: `feature/<spec>` → PR a `develop` (squash) → PR a `main` (merge) cuando se va a publicar. `main` y `develop` están protegidas: nada entra sin PR.
- Una rama por spec, creada desde `develop`. Nunca commits directos en `develop` ni `main`.
- Cada cambio terminado lleva su commit, solo en local.
- Nunca hacer push, ni abrir o fusionar un PR, por cuenta propia. Después del commit, preguntar si se sube al repositorio y esperar la respuesta.
- Un sí vale solo para esa acción, no para las siguientes.
