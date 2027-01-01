# Spec 3: Tablas y seguridad por usuario

**Objetivo:** crear las tablas de `docs/mer.drawio` de modo que la propia base impida ver o mezclar datos de otro usuario, y rechace datos que no cuadran.

**Depende de:** specs 1 y 2.

## Alcance

- Las seis tablas, con sus reglas y permisos.
- Consultas básicas en `src/data/` y datos inventados para desarrollo.

Fuera: pantallas.

## Cambios al MER

1. **`entries.status` agrega `skipped`:** para decir "este mes no pago el gimnasio" sin borrar el gasto fijo.
2. **`recurring_amounts` agrega `user_id`:** todas las tablas se protegen con la misma regla.
3. **Relaciones que incluyen al usuario:** un abono no puede apuntar a la meta de otra persona, ni por error.

## Decisión principal: lo repetido se calcula, no se copia

El salario y los gastos fijos **no crean una fila por cada mes futuro**. La app calcula su valor con la fecha de vigencia y guarda la fila solo cuando se paga, se cambia o se omite ese mes.

- Subir un precio actualiza solo los meses pendientes desde esa fecha.
- Lo pagado ya está guardado, así que no cambia.
- Se puede mirar cualquier mes futuro sin generar nada antes.

`repricePending`, de la spec 0, dejó de hacer falta y se eliminó.

Los abonos de las metas sí se guardan siempre, porque cada uno se puede mover y cambiar.

## Reglas que hace cumplir la base

- Montos mayores o iguales a cero; el total de una meta, mayor que cero.
- `month` es siempre el día 1.
- Pagado exige monto real; pendiente y omitido no lo tienen.
- Un gasto no puede venir de una meta y de un gasto fijo a la vez.
- Un solo registro por gasto fijo y mes, y un solo salario por mes.
- Un gasto fijo o una meta con pagos no se borra: se termina o se cancela.
- Borrar un usuario borra sus datos.
- Nadie puede vaciar una tabla (`TRUNCATE`): Supabase lo permite por defecto y se salta RLS.

## Archivos

- `src/data/schema.ts` y una migración
- `src/data/incomes.ts`, `recurring.ts`, `entries.ts`, `goals.ts` y `month.ts`
- `src/data/connect.ts`: opciones de la conexión
- `src/domain/month-view.ts`: une lo guardado con lo calculado
- `supabase/seed.sql`: usuario de prueba y datos inventados
- `docs/mer.drawio`, actualizado

## Pasos

1. Tablas, reglas y permisos.
2. Tests de seguridad con dos usuarios.
3. `month-view.ts` con sus tests.
4. Consultas y datos inventados.

## Criterios de aceptación

- [x] Un usuario no puede leer, crear, cambiar ni borrar nada de otro, en ninguna tabla.
- [x] Ninguna tabla queda sin RLS; un test falla si se agrega una sin protección.
- [x] La base rechaza cada caso de la lista de reglas.
- [x] Subir un gasto fijo no cambia ningún mes pagado.
- [x] `bun run db:reset` deja la base con datos inventados listos para usar.
