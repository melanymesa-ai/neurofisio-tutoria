# Guía de instalación (paso a paso, sin saber programar)

Tiempo aproximado: **30–40 minutos**, una sola vez. Mejor desde un ordenador; después todo se usa también desde el móvil.

## Cómo funciona, en una frase

| Pieza | Qué es | Dónde vive | ¿Quién lo ve? |
|---|---|---|---|
| **La pantalla** | Lo que abrís en el móvil o el ordenador | GitHub Pages (gratis) | Es pública, pero **no contiene datos** |
| **La base de datos** | Donde se guardan las cuentas y los registros | Supabase (gratis) | Cada residente, **solo lo suyo**; tú, **todo** |

Piensa en la pantalla como la puerta de un archivo y en Supabase como el archivo con cerradura: cada uno entra con su correo y su contraseña, y el archivo solo le enseña lo que le corresponde.

Haremos las cosas en este orden: **1) GitHub → 2) Supabase → 3) conectar y publicar → 4) primeras cuentas.**

> Los nombres de botones de GitHub y Supabase están en inglés y pueden cambiar ligeramente con el tiempo. Si algo no coincide, busca el más parecido o pregúntame.

---

## Parte 1 · Cuenta de GitHub (gratis)

1. Entra en **github.com/signup**.
2. Escribe tu correo, una contraseña y un **nombre de usuario**. Ese nombre formará parte de la dirección de la app (`tunombre.github.io/...`), así que elige algo neutro, por ejemplo `neurofisio-tutora`.
3. Confirma el código que te llega por correo. Si te pregunta por planes, elige **Free**.

---

## Parte 2 · La base de datos (Supabase)

### 2.1 Crea la cuenta y el proyecto
1. Entra en **supabase.com** › **Start your project**. Elige **Continue with GitHub** (así no necesitas otra contraseña) y autoriza.
2. Si te pide crear una organización: nombre el que quieras (p. ej. `Neurofisiología`), tipo **Personal**, plan **Free**.
3. **New project**:
   - Project name: `registro-residentes`
   - Database password: pulsa **Generate a password** y guárdala en un sitio seguro (la app no la usa, pero conviene tenerla).
   - Region: una de **Europa** (por ejemplo, *West EU* o *Central EU*).
   - Si ves una opción **Enable Data API**, déjala **activada**.
4. **Create new project** y espera uno o dos minutos a que termine de prepararse.

### 2.2 Instala las tablas y la seguridad
1. En la barra lateral izquierda, abre **SQL Editor**.
2. Pulsa **+ New query** (o «New SQL snippet»).
3. Abre el archivo **`supabase/instalar.sql`** de este proyecto, copia **todo** su contenido y pégalo.
4. Pulsa **Run**. Si aparece un aviso de que la consulta tiene operaciones «destructivas», confirma con **Run this query**: es normal, el script se puede repetir sin perder datos.
5. Abajo debe poner **Success. No rows returned**.

Para comprobarlo, abre **Table Editor** en la barra lateral: verás las tablas `catalogo` (ya con las pruebas), `personas` y `registros`.

### 2.3 Ajusta el acceso por correo
Supabase, en su plan gratuito, solo envía correos a los miembros del proyecto. Por eso desactivamos la confirmación por correo: **nadie puede crear cuenta si tú no has dado de alta su correo antes**, así que no hace falta.

1. Barra lateral › **Authentication** › **Sign In / Providers** (en algunas versiones, *Providers › Email*).
2. Desactiva **Confirm email**.
3. Comprueba que **Allow new users to sign up** sigue **activado**.
4. (Opcional) Si ves **Minimum password length**, ponlo en **8**.
5. **Save**.

### 2.4 Copia las dos claves de conexión
Pulsa el botón **Connect** de la parte superior, o ve a **Project Settings** (engranaje):
- **Project URL**: algo como `https://abcdefghijkl.supabase.co` (en *Data API* o en *Connect*).
- **Publishable key**: empieza por `sb_publishable_…` (en *API Keys*). En proyectos antiguos se llama **anon public**.

Guárdalas en una nota. Ambas son públicas por diseño: la seguridad la ponen las reglas que instalaste en el paso 2.2.

> ⚠️ **Nunca** copies la clave **secret** (`sb_secret_…`) ni la **service_role**. Esas no deben salir de Supabase.

---

## Parte 3 · Publicar la pantalla (GitHub Pages)

### 3.1 Crea el repositorio
1. En GitHub, arriba a la derecha: **+ › New repository**.
2. Repository name: **registro-residentes**. Marca **Public** (obligatorio para Pages gratis; aquí no hay datos).
3. **Create repository**.

> Atajo: si prefieres, dime el nombre del repositorio y subo yo los archivos. Entonces sáltate el 3.2.

### 3.2 Sube los archivos
1. En la página del repositorio, pulsa **uploading an existing file**.
2. Arrastra: `index.html`, `styles.css`, `app.js`, `config.js` (y, como copia, `README.md`, `GUIA.md` y la carpeta `supabase`).
3. **Commit changes** (significa «guardar»).

### 3.3 Conecta la pantalla con Supabase
1. Abre **config.js** en GitHub y pulsa el **lápiz ✏️**.
2. Pega tus dos valores del paso 2.4 entre las comillas:
   ```js
   SUPABASE_URL: 'https://abcdefghijkl.supabase.co',
   SUPABASE_KEY: 'sb_publishable_xxxxxxxxxxxx'
   ```
3. **Commit changes**.

### 3.4 Enciende GitHub Pages
1. En el repositorio: **Settings › Pages**.
2. Source: **Deploy from a branch**. Branch: **main**, carpeta **/(root)** › **Save**.
3. Espera 1–2 minutos y recarga. Aparecerá: *Your site is live at* `https://tunombre.github.io/registro-residentes/`.

---

## Parte 4 · Primeras cuentas

### 4.1 Tu cuenta de tutora (hazlo enseguida)
1. Abre tu dirección de la app.
2. Elige **Primera vez**, escribe **tu correo** y una contraseña (mínimo 8 caracteres) › **Crear cuenta**.
3. **La primera cuenta que se crea es la de la tutora.** Por eso conviene hacerlo nada más publicar.

### 4.2 Da de alta a tus residentes
1. Pestaña **Residentes** › **Añadir residente**: alias (iniciales o código, nunca el nombre completo), su correo y el curso en que fueron R1.
2. Pásales la dirección de la app y diles que elijan **Primera vez** con ese mismo correo.
3. Cuando creen su contraseña, en la columna **Cuenta** pasará de «Pendiente» a «Creada».

Pídeles que la añadan a la pantalla de inicio del móvil para usarla como una app:
- iPhone (Safari): **Compartir › Añadir a pantalla de inicio**.
- Android (Chrome): menú **⋮ › Añadir a pantalla de inicio**.

---

## El día a día

**Cambio de año en junio.** No tienes que hacer nada: cada 1 de junio, R1 pasa a R2… y R4 a «Finalizado». Los registros antiguos conservan el año que tenía el residente al hacerlos. Solo tienes que **añadir a los nuevos R1** y, si quieres, desmarcar «Puede registrar actividad» a quien termina. Sus datos no se borran.

**Catálogo de pruebas.** Pestaña **Pruebas**: añade las que falten y oculta las que no uséis. Ocultar no borra nada de las estadísticas.

**Informes.** En **Resumen** eliges curso y residente: semana, mes, evolución y desglose por prueba. **Descargar CSV** genera un archivo para Excel.

**Si alguien olvida su contraseña.** En Supabase: **Authentication › Users** › busca su correo › **Delete user**. Sus registros **no** se borran. Después, el residente vuelve a entrar con **Primera vez** y elige una contraseña nueva. (Si la olvidas tú, haz lo mismo con tu correo.)

**Pausa por inactividad.** En el plan gratuito, Supabase **pausa el proyecto si pasa una semana sin uso** (por ejemplo, en vacaciones). Los datos no se pierden y te avisa por correo antes. Para reactivarlo: entra en supabase.com, abre el proyecto y pulsa **Restore project**. Si la app dice «El servidor no responde», suele ser esto.

**Copia de seguridad.** El plan gratuito no incluye copias descargables. Al final de cada curso (y cuando quieras), descarga el CSV del curso completo desde **Resumen** con «Todos los residentes». También puedes exportar cualquier tabla en Supabase › **Table Editor** › **Export to CSV**.

---

## Privacidad y seguridad (léelo una vez)

- **Nunca se registran datos de pacientes**: solo fecha, tipo de prueba, participación y cantidad. La nota es opcional y la app avisa de no usar datos identificativos.
- Los residentes aparecen con **alias** en estadísticas y exportaciones. El correo solo sirve para entrar y lo ves únicamente tú.
- **Cada residente ve y borra solo sus registros**, y no puede tocar los de otros ni el catálogo. Esto lo impone la propia base de datos, no la pantalla.
- Cada registro guarda **quién lo creó y cuándo**.
- Nadie sin cuenta puede leer nada, y solo pueden crear cuenta los correos que tú hayas dado de alta.
