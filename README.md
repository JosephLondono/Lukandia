# Lukandia

App web de finanzas personales: cuánto sobra cada mes, qué falta por pagar y si alcanza para el próximo plan. Empezó como un archivo de Excel difícil de usar en el celular.

<p>
  <img src="docs/images/mes.png" alt="Pantalla Mes en el celular: sobrante, ingresos y gastos por pagar" width="240">
  <img src="docs/images/metas.png" alt="Pantalla Metas: una deuda, un ahorro y una compra con su avance" width="240">
  <img src="docs/images/pagar.png" alt="Pagar menos de lo planeado y elegir a dónde va la diferencia" width="240">
</p>

![Pantalla Plan en el PC: seis meses lado a lado](docs/images/plan.png)

Los datos de las imágenes son inventados. **[Prueba la demo](https://lukandia.vercel.app/demo)**, sin cuenta: es la app completa con datos de ejemplo y corre entera en tu navegador. La versión con cuenta es de uso personal.

## Qué hace

- **Mes:** sobrante previsto y disponible hoy. Pagar toma dos toques, también un grupo completo, y se puede deshacer.
- **Metas:** deudas, ahorros y compras con abonos por mes. Pagar más o menos reacomoda el plan sin perder la cuenta.
- **Plan:** varios meses a la vez, editable con el teclado, y una simulación para probar una meta antes de crearla.
- **Ajustes:** salario y gastos fijos que cambian desde una fecha, sin alterar lo ya pagado.

## Cómo está hecha

Next.js (App Router), React, TypeScript, Tailwind, Supabase (PostgreSQL y login con Google), Drizzle, Zod y Bun.

Algunas decisiones:

- **La base protege los datos.** Cada tabla usa RLS y cada consulta corre con el usuario de la sesión, así que un error en la app no muestra datos de otra persona.
- **El navegador no recibe claves.** Todo pasa por el servidor, las cookies de sesión son `httpOnly` y el build falla si una variable llega al navegador.
- **Lo repetido se calcula.** Un gasto fijo no crea filas futuras: solo se guarda el mes que se paga, se cambia o se omite.
- **Las visitas se miden sin datos de la app.** Vercel recibe qué pantalla se abrió y cuánto tardó, sin parámetros ni identificadores.
- **La demo no toca el servidor.** Usa PGlite, un PostgreSQL dentro del navegador, con las mismas migraciones y consultas que la app.
- **El dinero son enteros**, y los cálculos viven en `src/domain/`, sin depender de la interfaz ni de la base.

El proyecto se construyó por partes, cada una con su [especificación](docs/specs/README.md). El modelo de datos está en [`docs/mer.drawio`](docs/mer.drawio).

## Usarla en tu equipo

Necesitas [Bun](https://bun.sh), Node.js 24 y [Podman](https://podman.io) o Docker.

```bash
bun install
cp .env.example .env.local            # valores locales: bun x supabase status
cp supabase/.env.example supabase/.env
bun run db:start
bun run db:reset                      # crea las tablas y datos inventados
bun run dev
```

En <http://localhost:3000> puedes entrar con el usuario de prueba, sin configurar Google. Para usar Google, sigue la [spec 2](docs/specs/02-auth.md).

| Comando | Para qué |
|---|---|
| `bun run test` | Tests de cálculos |
| `bun run test:db` | Tests de seguridad y guardado, contra la base local |
| `bun run lint` y `bun run typecheck` | Formato, lint y tipos |
| `bun run build` | Versión de producción |

`bun run db:start` usa Podman. Con Docker, ejecuta `bun x supabase start`.

## Seguridad

Para reportar un fallo en privado, mira [SECURITY.md](.github/SECURITY.md).

## Licencia

[MIT](LICENSE)
