# Spec 4: Ajustes, salario y gastos fijos

**Objetivo:** registrar una vez lo que se repite cada mes, y cambiarlo desde una fecha sin alterar el pasado.

**Depende de:** spec 3.

## Alcance

- Base visual: componentes, colores, modo claro y oscuro, y navegación.
- Pantalla `/ajustes` con salario y gastos fijos.

## Navegación

- **Celular:** barra inferior con Mes, Metas, Plan y Ajustes. Las que aún no existen dicen que no están listas.
- **PC:** la misma navegación, en una barra lateral.

## Salario

- Muestra el actual y su historial.
- "Cambiar salario" pide valor y fecha. Si es a mitad de mes, muestra antes de guardar cómo queda ese mes por días.
- Sirve igual para un aumento, una baja o quedarse sin salario (valor cero).
- Se puede programar un cambio futuro.

## Gastos fijos

- Nombre, valor, mes de inicio, mes final opcional y grupo opcional.
- El **grupo** suma varios gastos bajo un nombre, como hacía el Excel. No se repite: mayúsculas, tildes y espacios no crean otro.
- "Cambiar valor" pide desde qué mes, y muestra el antes y el después.
- "Terminar" fija el último mes; no borra los anteriores. Se puede reactivar quitándolo en "Corregir datos".
- "Borrar" es para un gasto creado por error. Si ya tiene pagos, solo se puede terminar.

## Corregir no es cambiar

- **Cambiar** es un valor nuevo desde una fecha.
- **Corregir** arregla un valor mal escrito. La app avisa que afectará los meses pendientes de ese período; los pagados no cambian.

## Pasos

1. Base visual y navegación.
2. Salario.
3. Gastos fijos y grupos.

## Criterios de aceptación

- [x] Un aumento desde una fecha no cambia los meses anteriores.
- [x] Un cambio a mitad de mes muestra el cálculo por días antes de guardar.
- [x] Un gasto fijo terminado deja de aparecer después de su último mes.
- [x] El total de un grupo es la suma de sus gastos.
- [x] Todo se puede hacer con una mano en el celular, con teclado numérico para los montos.
- [x] Al escribir un monto se ven los puntos de miles.
