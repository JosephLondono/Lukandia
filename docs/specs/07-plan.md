# Spec 7: Plan

**Objetivo:** ver varios meses lado a lado, como en el Excel, y saber si un plan futuro alcanza antes de comprometerse.

**Depende de:** spec 6.

## Qué se ve

- **PC:** una tabla con seis meses por defecto, y opción de doce. Filas: ingresos, gastos fijos, metas, gastos sueltos, total, sobrante y acumulado. Los nombres quedan fijos al desplazarse.
- **Celular:** una lista de meses con ingreso, gasto y sobrante. Al tocar uno, se abre en Mes.
- Lo pagado y lo pendiente se distinguen sin depender solo del color.
- Los meses con sobrante negativo quedan señalados.

## Acciones en el PC

- Editar un valor pendiente directamente en la tabla. Se mueve con el teclado: flechas, Enter y Escape.
- Lo pagado no se edita ahí; lleva a su detalle.
- Al editar un gasto fijo, pregunta si es solo ese mes o desde ese mes en adelante.
- Al editar un abono, aplica las reglas de la spec 6.

## Probar antes de decidir

"¿Y si...?" deja simular una meta nueva sobre la tabla (total, desde cuándo y cuánto por mes) y ver el sobrante de cada mes. No guarda nada hasta confirmar.

## Pasos

1. Tabla de solo lectura y lista para el celular.
2. Edición en la tabla.
3. Simulación.

## Criterios de aceptación

- [ ] Los totales de cada mes son iguales a los de la pantalla Mes.
- [ ] Simular no cambia ningún dato hasta confirmar.
- [ ] Se puede editar toda la tabla solo con el teclado.
- [ ] Doce meses cargan sin demora visible y con un número fijo de consultas.
