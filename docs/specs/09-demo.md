# Spec 9: Demo sin cuenta

**Objetivo:** que cualquier persona pruebe Lukandia completa desde el portafolio, sin cuenta ni instalación, y sin acercarse a los datos reales.

**Depende de:** specs 4 a 8.

## Cómo funciona

- El login tiene un enlace a `/demo`, que también se puede compartir directo.
- Es la misma app, con datos inventados: Mes, Metas, Plan y Ajustes.
- Todo corre en el navegador con PGlite, un PostgreSQL que funciona ahí mismo. No usa sesión ni llama a Supabase.
- Los cambios duran hasta recargar la página. Un aviso fijo lo dice.

## Decisiones

1. **Mismas tablas, reglas y cálculos.** La demo ejecuta las migraciones de `supabase/migrations/` y las consultas de `src/data/`. Así no se va quedando distinta de la app.
2. **Comandos compartidos** en `src/commands/`: validan y guardan sin saber dónde corren. En la app los ejecuta `runCommand`, en el servidor y con la sesión; en la demo, el navegador.
3. **Una sola entrada en el servidor.** `runCommand` comprueba el nombre del comando y la sesión antes de hacer nada.
4. **Solo en memoria.** No deja nada guardado en el equipo del visitante.
5. **El motor se descarga solo al abrir la demo**, unos 5,7 MB. El resto de la app no lo carga.

## Criterios de aceptación

- [x] Se abre sin cuenta y muestra las mismas cifras que la app con esos datos.
- [x] Pagar, deshacer, agregar, editar metas, cambiar el plan y los ajustes funcionan.
- [x] No envía cambios al servidor ni llama a Supabase.
- [x] La app real sigue pidiendo login, y sus pruebas pasan.
- [x] Un test falla si una migración nueva no funciona en la demo.
- [ ] Carga en un tiempo razonable en un celular real, ya publicada.

## Riesgos

- **Una migración que use algo propio de Supabase** puede no existir en PGlite. Se agrega a `src/app/demo/setup.ts`, y el test avisa.
- **Conexiones lentas:** la primera carga puede tardar varios segundos.
