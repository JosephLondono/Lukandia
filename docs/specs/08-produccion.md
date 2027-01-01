# Spec 8: Producción

**Objetivo:** usar la app de verdad desde el celular y el PC, con los datos reales protegidos y respaldados.

**Depende de:** specs 1 a 7. Se puede adelantar después de la 5 para usar antes la pantalla Mes.

## Alcance

- Proyecto de Supabase en la nube y publicación en Vercel.
- Login de Google en producción.
- App instalable (PWA).
- Copias de seguridad.
- README del repositorio, con capturas de datos inventados.

## Decisiones propuestas

1. **Planes gratuitos** de Supabase y Vercel.
2. **Misma región** para la app y la base, la más cercana disponible.
3. **Migraciones a mano:** el usuario aprueba cada una, después de una copia de seguridad. Claude no se conecta a producción sin que se lo pidan.
4. **Las vistas previas de Vercel quedan sin base de datos**, para que nunca toquen los datos reales.
5. **Instalable, pero necesita internet.** Los datos financieros no se guardan en el dispositivo.

## Copias de seguridad

El plan gratuito de Supabase no las incluye.

- `bun run db:backup` descarga una copia a `private/`, y el usuario la guarda en un lugar propio fuera del PC.
- Nunca se guardan en GitHub, porque el repositorio es público.
- Antes de meter datos reales se prueba a restaurar una copia en la base local. Esa copia se borra al terminar.
- Recomendado: una por semana y una antes de cada migración.

## Qué debe hacer el usuario

1. Crear el proyecto en Supabase y guardar su contraseña.
2. Entrar a Vercel con GitHub y conectar el repositorio.
3. Agregar en Google Cloud las direcciones de producción.
4. Escribir todas las variables en Vercel como sensibles, solo para producción, y las de Google en Supabase. Sin pegarlas en el chat.

## Pasos

1. Supabase en la nube: migraciones, rol de la app, correo autorizado y Data API apagada. Activar la función `before_user_created` y apagar el ingreso con correo y contraseña.
2. Vercel y login con Google.
3. Copia de seguridad y prueba de restauración.
4. App instalable y revisión en el celular real.
5. Comparar dos meses con el Excel.
6. README.

## Criterios de aceptación

- [ ] El usuario entra con Google desde el celular y el PC, y ve los mismos datos.
- [ ] Otro correo no puede entrar.
- [ ] La app se instala en el celular y abre a pantalla completa.
- [ ] Las tablas no son accesibles con la clave pública.
- [ ] Una copia restaurada tiene los mismos registros y totales.
- [ ] Dos meses coinciden con el Excel, salvo los errores ya conocidos de sus fórmulas.
- [ ] El repositorio y su historial no contienen claves ni datos reales.
- [ ] Los archivos publicados que recibe el navegador no contienen ninguna variable.

## Riesgos

- **Pausa por inactividad:** Supabase pausa los proyectos gratuitos tras una semana sin uso, y hay que reactivarlos a mano desde su panel.
- **Límites gratuitos:** pueden cambiar; se revisan antes de publicar.
