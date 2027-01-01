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
2. **Misma región** para la app y la base: el este de Estados Unidos, que es la que Vercel usa por defecto.
3. **Migraciones automáticas al llegar a `main`**, con la integración de Supabase con GitHub. El usuario las aprueba al fusionar el PR a `main`, y antes hace una copia de seguridad si cambian tablas con datos. Claude no se conecta a producción sin que se lo pidan.
4. **Las vistas previas de Vercel quedan sin base de datos**, para que nunca toquen los datos reales. Sirven para saber si el build pasa; la app no abre en ellas. Los PR se prueban en local.
5. **Instalable, pero necesita internet.** Los datos financieros no se guardan en el dispositivo.

## Copias de seguridad

El plan gratuito de Supabase no las incluye.

- `bun run db:backup` descarga una copia a `private/copias/`, y el usuario la guarda en un lugar propio fuera del PC. No incluye sesiones ni tokens de acceso.
- Nunca se guardan en GitHub, porque el repositorio es público.
- Antes de meter datos reales se prueba a restaurar una copia en la base local. Esa copia se borra al terminar.
- Recomendado: una por semana y una antes de cada migración.

## Qué debe hacer el usuario

Ninguna clave se pega en el chat ni se guarda en el proyecto: van en un gestor de contraseñas, en Supabase o en Vercel.

### 1. Base de datos en Supabase

1. En <https://supabase.com/dashboard>, crear el proyecto `lukandia` en la región **East US (North Virginia)** y guardar la contraseña de la base. Luego, en **Integrations → Data API**, apagar **Enable Data API**.
2. En **Project Settings → Integrations → GitHub Integration**, autorizar GitHub y elegir este repositorio:
   - **Working directory:** `.`
   - **Deploy to production:** activado, con la rama `main`.
   - **Automatic branching:** desactivado; es del plan de pago.

   Desde entonces, cada vez que algo llega a `main`, Supabase aplica las migraciones nuevas. No usa `seed.sql` ni la configuración de login de `supabase/config.jsonc`, que son solo locales. No agregar un bloque `remotes` a ese archivo: haría que sí los usara.
3. Generar otra contraseña larga, solo con letras y números, para el usuario de la app. Cuando las migraciones ya estén aplicadas, en **SQL Editor**, ejecutar una sola vez lo siguiente y no guardar la consulta:
   ```sql
   alter role app_server with password '<contraseña de la app>';
   insert into app_private.allowed_emails (email) values ('<tu correo, en minúsculas>');
   ```

### 2. Vercel

1. En <https://vercel.com/new>, importar el repositorio. La rama de producción es `main`.
2. Agregar estas variables **solo para Production** y marcadas como **Secret** (antes, "Sensitive"):

   | Variable | De dónde sale |
   |---|---|
   | `DATABASE_URL` | Supabase, botón **Connect**, **Transaction pooler**. Cambiar el usuario `postgres.<ref>` por `app_server.<ref>` y la contraseña por la de la app |
   | `SUPABASE_URL` | `https://<ref>.supabase.co` |
   | `SUPABASE_PUBLISHABLE_KEY` | Supabase, **Settings → API Keys**: la que empieza por `sb_publishable_` |

3. Publicar y anotar la dirección, por ejemplo `https://lukandia.vercel.app`.

### 3. Login con Google

1. En Google Cloud, en el mismo cliente de la spec 2, **agregar** sin borrar las anteriores:
   - Origen: `https://<dirección de Vercel>`
   - Redirección: la **Callback URL** que muestra Supabase en la página del proveedor Google. Suele ser `https://<ref>.supabase.co/auth/v1/callback`
2. En Supabase, **Authentication**:
   - **URL Configuration:** Site URL `https://<dirección de Vercel>` y, en Redirect URLs, `https://<dirección de Vercel>/auth/callback`.
   - **Hooks:** activar **Before User Created** con la función `app_private.before_user_created`.
   - **Sign In / Providers:** activar Google con el ID y el secreto, y apagar Email.

El hook va antes que el primer ingreso: sin él, cualquier cuenta de Google podría registrarse.

### 4. Comprobar

1. `https://<dirección de Vercel>/api/health` responde `{"ok":true}`.
2. Entrar con otra cuenta de Google: debe decir que no tiene acceso. Mientras la app de Google esté en modo de prueba, esa cuenta debe estar en la lista de usuarios de prueba.
3. Entrar con la cuenta propia, desde el PC y el celular.
4. Instalarla: en Android, menú de Chrome, **Instalar app**; en iPhone, Safari, **Compartir → Agregar a inicio**.

### 5. Primera copia de seguridad

Con algún dato de prueba ya guardado, y antes de los reales. Los dos primeros comandos conectan el CLI y se hacen una sola vez; `<ref>` es el código del proyecto, que sale en su dirección:

```bash
bun x supabase login
bun x supabase link --project-ref <ref>
bun run db:backup
bun run db:restore private/copias/<archivo>.sql
bun run db:reset
```

`db:restore` carga la copia en la base **local** y comprueba que tenga los mismos registros y totales. `db:reset` la borra de ahí.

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
