# Specs

Cada parte de la app tiene su spec. Se construye una a la vez, solo después de aprobarla, y se cierra cuando cumple todos sus criterios de aceptación.

| # | Spec | Al terminar puedes | Estado |
|---|---|---|---|
| 0 | Cálculos de finanzas (`src/domain/`) | Confiar en las cuentas | Hecha |
| 1 | [Base de datos y conexión](01-base-de-datos.md) | Encender la app conectada a su base | Hecha |
| 2 | [Login con Google](02-auth.md) | Entrar solo tú | Hecha |
| 3 | [Tablas y seguridad](03-tablas.md) | Guardar datos sin riesgo de mezclarlos | Hecha |
| 4 | [Ajustes: salario y gastos fijos](04-ajustes.md) | Registrar lo que se repite cada mes | Hecha |
| 5 | [Mes](05-mes.md) | Llevar el mes desde el celular | Hecha |
| 6 | [Metas](06-metas.md) | Manejar deudas, ahorros y compras | Hecha |
| 7 | [Plan](07-plan.md) | Ver varios meses a la vez, como en el Excel | Hecha |
| 8 | [Producción](08-produccion.md) | Usarla de verdad en el celular y el PC | En curso |
| 9 | [Demo sin cuenta](09-demo.md) | Mostrarla en el portafolio sin arriesgar tus datos | En curso |

Estados: Propuesta → Aprobada → En curso → Hecha. Cada spec depende de las anteriores.

## Reglas para todas

- Tests, tipos, lint y build pasan antes de cerrar una spec.
- Toda pantalla se revisa en tamaño de celular (390 px) y de PC, con datos inventados.
- Toda pantalla contempla: cargando, vacía, con error y con datos.
- Los montos son pesos enteros y se muestran como `$ 1.250.000`.
- Todo dato que llega del navegador se valida en el servidor.
- **Ninguna variable llega al navegador.** No se usa `NEXT_PUBLIC_`; todas se leen solo en el servidor y se tratan como secretas. Una excepción necesita aprobación y se anota en su spec.
- Errores, registros y respuestas no muestran claves, direcciones internas ni detalles técnicos al usuario.
- Los cálculos viven en `src/domain/`; las pantallas no hacen cuentas.

## Fuera de la primera versión

Uso sin internet, conexión con bancos, importar el Excel, varias monedas, intereses y gráficas.
