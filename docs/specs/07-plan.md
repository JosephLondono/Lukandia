# Spec 7: Plan

**Objetivo:** ver varios meses lado a lado, como en el Excel, y saber si un plan futuro alcanza antes de comprometerse.

**Depende de:** spec 6.

## Qué se ve

- **Meses:** los próximos seis por defecto. También los próximos doce, este semestre o el próximo (enero a junio, julio a diciembre), o cualquier rango eligiendo el mes inicial y el final, hasta 24 meses. El final solo ofrece meses desde el inicial.
- **PC:** una tabla con esos meses. Filas: ingresos, gastos fijos, metas, gastos sueltos, total, sobrante y acumulado. Los nombres quedan fijos al desplazarse.
- **Celular:** una lista de meses con ingreso, gasto y sobrante. Al tocar uno, se abre en Mes.
- Lo pagado y lo pendiente se distinguen sin depender solo del color.
- Los meses con sobrante negativo quedan señalados.

## Acciones en el PC

- Editar un valor pendiente directamente en la tabla. Se mueve con el teclado: flechas, Enter y Escape.
- Lo pagado no se edita ahí; lleva a su detalle.
- Al editar un gasto fijo, pregunta si es solo ese mes o desde ese mes en adelante.
- El salario pregunta lo mismo que un gasto fijo. Un gasto suelto o un ingreso extra se guarda directo.
- Al editar un abono, aplica las reglas de la spec 6.
- Si en un mes hay varios registros con el mismo nombre, la celda los suma y abre ese mes.

## Probar antes de decidir

"¿Y si...?" deja simular una meta nueva sobre la tabla (total, desde cuándo y cuánto por mes) y ver el sobrante de cada mes. No guarda nada hasta confirmar.

## Pasos

1. Tabla de solo lectura y lista para el celular.
2. Edición en la tabla.
3. Simulación.

## Criterios de aceptación

- [x] Los totales de cada mes son iguales a los de la pantalla Mes.
- [x] Simular no cambia ningún dato hasta confirmar.
- [x] Se puede editar toda la tabla solo con el teclado.
- [x] Doce meses cargan sin demora visible y con un número fijo de consultas.
