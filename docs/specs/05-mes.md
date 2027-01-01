# Spec 5: Mes

**Objetivo:** abrir la app en el celular, ver cuánto sobra y registrar o pagar algo en segundos. Es la pantalla de inicio.

**Depende de:** spec 4.

## Qué se ve

1. **Sobrante** del mes, grande y arriba, con ingresos y gastos debajo.
2. **Pendientes**, primero los que vencen antes.
3. **Pagados**, atenuados.
4. Los grupos aparecen como una sola línea que se abre.

Flechas para cambiar de mes, y un botón para volver al actual.

## Acciones

| Acción | Cómo |
|---|---|
| Pagar | Un toque en el gasto y confirmar. El monto viene escrito y se puede cambiar |
| Pagar un grupo | Botón "Pagar" del grupo y confirmar. Van todos marcados; se puede quitar alguno o cambiar su monto. Se paga todo o nada |
| Agregar gasto | Botón `+`: nombre y monto. Queda pagado hoy, salvo que se marque pendiente |
| Agregar ingreso extra | Desde el mismo botón `+` |
| Recibir salario | Igual que pagar; se puede corregir el monto |
| Omitir | Solo este mes, para gastos fijos |
| Cambiar el valor de un mes | Desde el gasto fijo; los demás meses no cambian |
| Deshacer | Tras pagar u omitir, un aviso permite revertirlo |
| Corregir o borrar | Desde el detalle del gasto |

## Reglas

- El sobrante cuenta lo pendiente con su valor planeado y lo pagado con el real.
- Se distingue el **sobrante previsto** (si se paga todo) del **disponible hoy** (recibido menos pagado).
- El sobrante no pasa al mes siguiente. El **acumulado** se muestra aparte, desde el primer mes con datos.
- Un gasto pendiente de un mes pasado sigue en su mes, y la app avisa que quedó atrasado.
- Un sobrante negativo se muestra con signo y texto, no solo con color.
- Un abono de una meta se paga desde aquí igual que desde Metas (spec 6).

## Pasos

1. Ver el mes y cambiar entre meses.
2. Pagar, recibir y deshacer.
3. Agregar, corregir, omitir y borrar.
4. Acumulado y avisos de atrasados.

## Criterios de aceptación

- [x] Pagar un gasto con su valor previsto toma dos toques.
- [x] Agregar un gasto toma menos de diez segundos en el celular.
- [x] Pagar un valor distinto actualiza el sobrante, y el planeado se conserva.
- [x] Tocar dos veces seguidas no paga dos veces.
- [x] Deshacer deja todo como estaba.
- [x] Los totales coinciden con los de un mes de ejemplo calculado a mano.
