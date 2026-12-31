# Spec 6: Metas

**Objetivo:** manejar deudas, ahorros y compras planeadas con abonos por mes, y cambiar de opinión sin que se dañen las cuentas.

**Depende de:** spec 5.

## Tipos

| Tipo | Ejemplo | Se muestra como |
|---|---|---|
| Deuda | Un préstamo | Baja hasta cero |
| Ahorro | La universidad | Sube hasta la meta |
| Compra | Un celular de 2.000.000 | Sube hasta la meta y termina con "Ya lo compré" |

Sin intereses.

## Pantallas

- **`/metas`:** activas con su avance, cuánto falta y en qué mes terminan. Las cerradas van aparte.
- **Detalle:** abonos por mes, pagados y pendientes.
- **Crear:** nombre, tipo y total. Luego, "¿en cuántos meses?" o "¿cuánto por mes?". Antes de guardar se ve el plan y cómo queda el sobrante de cada mes.

Los abonos aparecen también en la pantalla Mes y se pueden pagar desde ahí. Es el mismo registro.

## Cambiar de opinión

| Situación | Qué hace la app |
|---|---|
| Pago menos (100.000 de 250.000) | Propone un mes nuevo con lo que falta; también sumarlo al siguiente o repartirlo |
| Pago más | Descuenta desde el último abono |
| Este mes no pago | Mueve el abono al final |
| Quiero mover o cambiar un abono | Se edita, y la app muestra cuánto falta o sobra por planear |
| Cambia el total | Lo pagado no se toca; la diferencia se reparte o va a un mes nuevo |
| Ya no la quiero | Se cancela: se quitan los pendientes y los pagados quedan en su mes |

## Reglas

- Pagado + pendiente = total. Mientras se edita puede no cuadrar; la app lo avisa y no deja guardar así.
- Pagar y reacomodar ocurre en una sola transacción: se guarda todo o nada.
- Comprar lo ahorrado no crea otro gasto. Si costó más, la diferencia se agrega como gasto del mes; si costó menos, se corrige el total.
- Varios abonos de una misma meta pueden caer en el mismo mes.

## Pasos

1. Crear y ver metas.
2. Pagar desde Metas y desde Mes, con las tres opciones para lo que falta.
3. Aplazar, editar y cambiar el total.
4. Cerrar, cancelar y "Ya lo compré".

## Criterios de aceptación

- [ ] 500.000 en dos meses, pagando 100.000 el primero, queda en 100.000, 250.000 y 150.000.
- [ ] Un celular de 2.000.000 a 1.000.000 por mes ocupa enero y febrero, y baja el sobrante de ambos.
- [ ] Cada caso de la tabla conserva los pagos hechos y termina cuadrado.
- [ ] Un error a mitad de un pago no deja cambios a medias.
- [ ] La suma de los abonos en Mes y en Metas siempre coincide.
