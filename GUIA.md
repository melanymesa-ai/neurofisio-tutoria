# Guía de instalación (paso a paso, sin saber programar)

Tiempo aproximado: **30 minutos**, una sola vez.

## Cómo funciona, en una frase

La app tiene dos piezas:

| Pieza | Qué es | Dónde vive | ¿Quién lo ve? |
|---|---|---|---|
| **La pantalla** | Lo que abren tus residentes y tú en el móvil o el ordenador | GitHub Pages (gratis) | Es pública, pero **no contiene datos** |
| **El cuaderno** | La hoja de cálculo donde se apuntan los registros | Tu Google Drive | **Solo tú** |

Piensa en la pantalla como un formulario impreso que cualquiera puede ver, y en la hoja como el cajón con llave donde se guardan los formularios rellenos. Para escribir en el cajón hace falta usuario y PIN.

Necesitas: tu cuenta de Gmail y un ordenador (la instalación es más cómoda desde ordenador; después todo se usa desde el móvil).

---

## Parte 1 · El cuaderno (Google Sheets)

### 1.1 Crea la hoja
1. Abre **sheets.new** en el navegador (con tu Gmail iniciado). Se crea una hoja vacía.
2. Arriba a la izquierda, donde pone «Hoja de cálculo sin título», escribe: **Registro residentes**.

### 1.2 Pega el «motor»
1. En el menú: **Extensiones › Apps Script**. Se abre una pestaña nueva con un editor de código.
2. Verás un texto que empieza por `function myFunction()`. **Bórralo todo.**
3. Abre el archivo **`apps-script/Code.gs`** de este proyecto, copia **todo** su contenido y pégalo en el editor.
4. Pulsa el icono del **disquete** (Guardar). Arriba, cambia «Proyecto sin título» por **Registro residentes**.

### 1.3 Prepara la hoja (solo una vez)
1. En la barra de arriba del editor hay un desplegable con nombres de funciones. Elige **preparar**.
2. Pulsa **▷ Ejecutar**.
3. Google te pedirá permiso. Es normal: el código es tuyo y solo toca esta hoja.
   - **Revisar permisos** → elige tu cuenta.
   - Saldrá «Google no ha verificado esta aplicación». Pulsa **Configuración avanzada** → **Ir a Registro residentes (no seguro)** → **Permitir**.
4. Abajo verás «Ejecución completada». Vuelve a la pestaña de la hoja: ahora tiene tres pestañas, **Residentes**, **Catalogo** y **Registros**, con el catálogo de pruebas ya relleno.

### 1.4 Cambia tu PIN de tutora
Viene puesto **0000**. Cámbialo:
1. En el editor de Apps Script, en la barra lateral izquierda, pulsa el **engranaje ⚙ (Configuración del proyecto)**.
2. Baja hasta **Propiedades de la secuencia de comandos** → **Editar propiedades de la secuencia de comandos**.
3. En `ADMIN_PIN`, cambia `0000` por el PIN que quieras (solo cifras) → **Guardar**.

### 1.5 Publica el motor
1. Arriba a la derecha: **Implementar › Nueva implementación**.
2. Junto a «Seleccionar tipo», pulsa el **engranaje** → **Aplicación web**.
3. Rellena:
   - Descripción: `v1`
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
4. **Implementar**. Copia la **URL de la aplicación web** (termina en `/exec`). Guárdala en una nota: la necesitas en el paso 2.4.

> «Cualquier usuario» significa que la pantalla puede *hablar* con el motor, no que la gente vea tu hoja. Sin usuario y PIN correctos, el motor no entrega ni guarda nada.

---

## Parte 2 · La pantalla (GitHub Pages)

### 2.1 Crea tu cuenta de GitHub (gratis)
1. Entra en **github.com/signup**.
2. Escribe tu correo, una contraseña y un **nombre de usuario**. Ese nombre formará parte de la dirección de la app (`tunombre.github.io/...`), así que elige algo neutro, por ejemplo `neurofisio-tutora`.
3. Confirma el código que te llega por correo. Si te pregunta por planes, elige **Free**.

### 2.2 Crea el repositorio (la carpeta en la nube)
1. Arriba a la derecha, pulsa **+ › New repository**.
2. Repository name: **registro-residentes**
3. Marca **Public** (es obligatorio para GitHub Pages gratis; recuerda que aquí no hay datos).
4. Pulsa **Create repository**.

### 2.3 Sube los archivos
1. En la página del repositorio recién creado, pulsa el enlace **uploading an existing file**.
2. Arrastra estos archivos desde tu ordenador: `index.html`, `styles.css`, `app.js`, `config.js` (puedes subir también `GUIA.md`, `README.md` y la carpeta `apps-script` como copia de seguridad).
3. Abajo, pulsa **Commit changes** (significa «guardar»).

### 2.4 Conecta la pantalla con el cuaderno
1. En la lista de archivos, abre **config.js** y pulsa el **lápiz ✏️** (Edit).
2. Pega la URL que copiaste en el paso 1.5 entre las comillas:
   ```js
   API_URL: 'https://script.google.com/macros/s/XXXXXXXX/exec'
   ```
3. **Commit changes**.

### 2.5 Enciende GitHub Pages
1. En el repositorio: **Settings** (pestaña de arriba) › **Pages** (barra izquierda).
2. En «Build and deployment» › Source: **Deploy from a branch**. Branch: **main** y carpeta **/(root)** → **Save**.
3. Espera 1–2 minutos y recarga. Arriba aparecerá: *Your site is live at* `https://tunombre.github.io/registro-residentes/`.

¡Esa es tu herramienta! Ábrela, entra con usuario **tutora** y tu PIN.

---

## Parte 3 · Ponerla en marcha

1. **Añade a tus residentes** (pestaña *Residentes*): un **alias** (iniciales, nunca el nombre completo), el curso en que fueron R1 y un **PIN** de 4–8 cifras. Comunícales alias y PIN en persona.
2. **Pásales la dirección** y pídeles que la añadan a la pantalla de inicio del móvil para usarla como una app:
   - iPhone (Safari): botón **Compartir › Añadir a pantalla de inicio**.
   - Android (Chrome): menú **⋮ › Añadir a pantalla de inicio**.
3. Cada residente registra la prueba en unos segundos: fecha, área, prueba, si la **realizó**, la **informó** o **ambas**, y cuántas.

---

## El día a día

**Cambio de año en junio.** No tienes que hacer nada: el año de residencia se calcula solo. Cada 1 de junio, R1 pasa a R2… y R4 pasa a «Finalizado». Los registros antiguos conservan el año que tenía el residente cuando los hizo. Solo tienes que **añadir a los nuevos R1** y, si quieres, quitar el acceso a quien termina (*Editar › desmarcar «Puede entrar a registrar»*). Sus datos no se borran.

**Cambiar el catálogo de pruebas.** Abre la hoja › pestaña **Catalogo**:
- Para añadir una prueba, escribe una fila nueva: nivel (1–4), área, prueba y `TRUE` en «activo».
- Para ocultarla, cambia «activo» a `FALSE` (no borres filas que ya tengan registros, así las estadísticas antiguas siguen claras).
- Los cambios aparecen la próxima vez que se abra la app.

**Informes.** En *Resumen* eliges curso y residente, y ves la semana, el mes, la evolución y el desglose por prueba. **Descargar CSV** genera un archivo que se abre en Excel o Google Sheets. Y siempre tienes la hoja original en tu Drive.

**Si olvidas tu PIN de tutora**, repite el paso 1.4.

**Si algún día cambio el archivo `Code.gs`**, después de pegarlo: **Implementar › Gestionar implementaciones › ✏️ › Versión: Nueva versión › Implementar**. La URL no cambia.

---

## Privacidad y límites (léelo una vez)

- **Nunca se registran datos de pacientes**: solo fecha, tipo de prueba y cantidad. La nota es opcional y la app avisa de no usar datos identificativos.
- Los residentes aparecen con **alias**. La relación alias ↔ persona solo la conoces tú.
- El PIN es una **protección sencilla**, adecuada para datos de actividad anonimizados. No es apta para datos clínicos.
- Cada residente solo ve **sus propios** registros. Tú lo ves todo.
- Si la app dice «Sin conexión con el servidor», suele ser falta de cobertura: el registro no se ha guardado y hay que repetirlo.
