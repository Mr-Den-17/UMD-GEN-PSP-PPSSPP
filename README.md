# UMD GEN PSP · Android y Windows

Herramienta para **ISOs de PSP (UMD)**, disponible para **Android (APK)** y **Windows (EXE portable)**, y también utilizable directamente en el navegador. Eliges la carpeta de tu juego o un archivo ISO/CSO, y el programa decide solo qué tiene sentido ofrecerte a partir de ahí.

> Herramienta comunitaria, gratuita y sin fines de lucro. Lee la sección [Política y propósito](#política-y-propósito).

---

## Contenido

- [Descargas](#descargas)
- [Qué hace](#qué-hace)
- [Cómo usarlo](#cómo-usarlo)
- [Recorrido por la interfaz](#recorrido-por-la-interfaz)
- [Las cuatro acciones al abrir un ISO o CSO](#las-cuatro-acciones-al-abrir-un-iso-o-cso)
- [Ajustes](#ajustes)
- [Preguntas frecuentes](#preguntas-frecuentes)
- [Compilar (para colaboradores)](#compilar-para-colaboradores)
- [Política y propósito](#política-y-propósito)

---

## Descargas

Ve a la sección **Releases** del repositorio y descarga el archivo de tu plataforma:

| Plataforma | Archivo | Cómo usarlo |
|---|---|---|
| **Android** | `UMD GEN PSP v1.5.1.apk` | Ábrelo en el teléfono y acepta **instalar apps desconocidas**. No necesita permisos de almacenamiento: al guardar o escanear te pide la carpeta con el selector de Android. |
| **Windows** | `UMD GEN PSP v1.5.1.exe` | Portable: haz doble clic, no se instala. SmartScreen puede avisar porque el archivo no está firmado: **Más información → Ejecutar de todas formas**. |

---

## Qué hace

- **Comprime** la carpeta de un juego (con su `PSP_GAME`) en una **ISO** o directamente en un **CSO**.
- **Abre un ISO o un CSO** y, según lo que detecte, ofrece crear el otro formato, una copia con cambios, o convertirlo en el sitio.
- **Detecta automáticamente** los juegos dentro de una carpeta, aunque estén sueltos o mezclados con otros, y muestra su carátula (`ICON0.PNG`) para identificarlos de un vistazo.
- **Extrae** archivos sueltos o el juego completo.
- **Reemplaza** un archivo dentro de la imagen sin reordenar el resto del disco, y permite **quitar** un archivo de una compresión sin borrarlo de tu almacenamiento.
- **Verifica** con CRC32 que el archivo creado sea exacto al esperado.

---

## Cómo usarlo

### Comprimir (carpeta → ISO o CSO)

1. Abre la pestaña **Comprimir (ISO → CSO)**.
2. Pulsa **Seleccionar carpeta del juego** y elige la carpeta que contiene (en cualquier nivel) la carpeta `PSP_GAME`.
3. Si hay más de un juego dentro, la herramienta te deja elegir cuál.
4. Ajusta el **nivel de compresión**, revisa los archivos si quieres quitar alguno, y pulsa **Iniciar compresión**.

### Abrir ISO / CSO

1. Abre la pestaña **Abrir ISO / CSO**.
2. Pulsa **Seleccionar archivo** y elige tu `.cso` o `.iso`.
3. El programa identifica el formato y te ofrece cuatro acciones (ver la siguiente sección). Si quieres cambiar algo del juego primero, abre **Ver archivos del juego** y usa **Reemplazar**.

---

## Recorrido por la interfaz

### 1. Comprimir

<img src="docs/img/01-comprimir.png" width="320">

Pide la **carpeta** del juego, no un archivo.

### 2. Abrir un ISO

<img src="docs/img/02-abrir-iso.png" width="320">

Al detectar que el archivo ya es un ISO sin comprimir, ofrece crear un CSO (mismo contenido, más pequeño) o convertirlo en el sitio. **Crear nuevo ISO** queda atenuado porque, sin ningún cambio, sería una copia idéntica.

### 3. Abrir un CSO

<img src="docs/img/03-abrir-cso.png" width="320">

Al revés: con un CSO cargado, lo natural es crear el ISO descomprimido; crear "otro CSO" solo tiene sentido si antes reemplazaste algún archivo.

### 4. Elegir el juego

<img src="docs/img/04-elegir-juego.png" width="320">

Si la carpeta elegida contiene uno o varios juegos (sueltos o en subcarpetas), aparecen listados aquí junto con su carátula (`ICON0.PNG`) y su ruta. Si a alguno le falta `UMD_DATA.BIN`, la herramienta lo crea automáticamente; si ese archivo parece pertenecer a otro juego distinto, se muestra un aviso, pero igualmente puedes elegirlo.

### 5. Archivos del juego

<img src="docs/img/05-comprimir-cargado.png" width="320">

Desde **Ver archivos del juego** puedes **Reemplazar** cualquier archivo antes de generar el resultado. En la pestaña Comprimir, además puedes **Quitar** un archivo de esa compresión (no se borra de tu almacenamiento, solo no se incluye); en Abrir ISO/CSO, en su lugar puedes **Extraer** cada archivo por separado.

### 6. Ajustes

<table><tr>
<td><img src="docs/img/06-ajustes.png" width="300"></td>
<td><img src="docs/img/07-ajustes-claro.png" width="300"></td>
</tr></table>

- **Tema**: oscuro o claro.
- **Texto** e **Iconos**: tamaño de la interfaz.
- **Funciones experimentales**: panel protegido con contraseña, gestionada por la comunidad.

### 7. Políticas

<img src="docs/img/08-politicas.png" width="320">

Accesible desde el ⓘ de la cabecera.

---

## Las cuatro acciones al abrir un ISO o CSO

Al cargar un archivo en **Abrir ISO / CSO**, el programa ya sabe si es un ISO o un CSO, y adapta los botones en consecuencia. Si cargaste un ISO, los nombres son los de la izquierda; si cargaste un CSO, son los de la derecha.

| Botón | Con un ISO cargado | Con un CSO cargado | Cuándo se activa |
|---|---|---|---|
| 1 | **Crear nuevo ISO** | **Crear nuevo CSO** | Solo si reemplazaste algún archivo. Crea una copia en el **mismo formato** que ya tenías, con el cambio aplicado. Sin ningún cambio sería una copia idéntica, así que queda desactivado. |
| 2 | **Crear nuevo CSO** | **Crear nuevo ISO** | Siempre. Es una conversión real al **formato contrario**, haya o no cambios. Nunca toca el archivo original. |
| 3 | **Convertir a CSO** | **Convertir a ISO** | Siempre, pero con una advertencia antes de ejecutarse: esta opción **reemplaza** el archivo original por el convertido. Útil cuando no quieres quedarte con los dos formatos a la vez. |
| 4 | **Extraer todo** | **Extraer todo** | Siempre. Copia los archivos del juego directamente a una carpeta, sin crear ningún disco. Es la opción más rápida y la que no ocupa espacio de más; además, PPSSPP puede abrir un `.cso` o jugar directamente desde la carpeta extraída, así que crear un ISO solo hace falta si lo necesitas tal cual para otra herramienta. |

Los botones 1 y 2 **nunca** sobrescriben nada: siempre crean un archivo nuevo. Solo el botón 3 (**Convertir**) reemplaza el original, y por eso pide confirmación primero. En Android, la conversión se escribe primero en un archivo temporal y solo se sustituye el anterior una vez termina con éxito, para que un cierre o una interrupción a mitad de camino no deje el juego dañado.

---

## Ajustes

| Opción | Qué hace |
|---|---|
| **Nivel CSO (1-9)** | Nivel de compresión. Más alto = más pequeño, pero más lento. |
| **Salida CSO / ISO** | En la pestaña Comprimir, elige si el resultado se comprime o se deja como ISO plana. |
| **Carpeta de destino** | Dónde se guardan los archivos creados en Android. En Windows y en el navegador se elige al guardar cada archivo. |
| **Verificar CRC32** | Relee el archivo recién creado y lo compara con el original antes de darlo por válido. |
| **Limpiar selección** | Descarta el juego actual sin tener que volver a abrir la app. |
| **Quitar** (en Comprimir) | Excluye un archivo de esa compresión sin borrarlo de tu almacenamiento. Pide confirmación cada vez. |

---

## Preguntas frecuentes

**¿La herramienta incluye algún juego?**
No. Debes usar tu propia copia.

**¿Se sube mi archivo a algún servidor?**
No. Todo se procesa localmente en tu dispositivo, tanto en el navegador como en la APK y el EXE.

**¿Por qué dice que faltan archivos reconocibles en una carpeta?**
Porque ninguna de sus subcarpetas contiene una carpeta `PSP_GAME`. Elige una carpeta superior o la que contiene directamente al juego.

**¿Por qué aparece el aviso de que `UMD_DATA.BIN` podría ser de otro juego?**
Es solo informativo: el identificador de ese archivo no coincide con el de `PARAM.SFO`. Puedes seleccionarlo igualmente si sabes que es el correcto.

**¿Por qué "Crear nuevo ISO" (o CSO) a veces no se puede pulsar?**
Porque no hay ningún cambio que aplicar: generar esa copia sería idéntica, byte a byte, a la que ya tienes. Reemplaza un archivo primero, o usa directamente "Crear nuevo" en el otro formato.

**¿Necesito crear siempre un ISO para jugar?**
No. PPSSPP puede abrir un `.cso` directamente, o jugar desde la carpeta de archivos ya extraída. Crea el ISO completo solo si otra herramienta o tu consola lo necesita en ese formato; para lo demás, usa **Extraer todo**.

---

## Compilar (para colaboradores)

El workflow de GitHub Actions compila el APK sin firmar (depuración) si no hay claves configuradas. Para generar un APK firmado de verdad, añade estos secretos en **Settings → Secrets and variables → Actions** del repositorio:

| Secreto | Contenido |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Tu keystore `.jks`/`.keystore` codificado en Base64 |
| `ANDROID_KEYSTORE_PASSWORD` | Contraseña del keystore |
| `ANDROID_KEY_ALIAS` | Alias de la clave |
| `ANDROID_KEY_PASSWORD` | Contraseña de la clave |

Si faltan, el workflow compila igualmente un APK de depuración sin firmar, como antes.

### Releases automáticos

El workflow publica solo un **release** con el APK y el EXE cuando termina de compilar. La versión sale siempre de `desktop/package.json` (hoy **1.5.1**): para sacar una versión nueva, cámbiala ahí y en `package.json`.

- **Desde la pestaña Actions:** *Build Android + Windows → Run workflow*. Desmarca *Publicar un release* si solo quieres los archivos como artefactos.
- **Con una etiqueta:** `git tag v1.5.1 && git push origin v1.5.1` compila y publica `v1.5.1`. Si la etiqueta no coincide con la versión de `desktop/package.json`, el workflow se detiene con un aviso.

El release se titula `UMD GEN PSP v1.5.1` y su descripción solo lista las descargas (Android y Windows). Los archivos se muestran como `UMD GEN PSP v1.5.1.apk` y `UMD GEN PSP v1.5.1.exe`; GitHub no admite espacios en el nombre real, así que al descargarlos se guardan como `UMD-GEN-PSP_v1.5.1.apk` y `UMD-GEN-PSP_v1.5.1.exe`. Si el release de esa versión ya existe, se reemplazan sus archivos y su descripción. El APK lleva la misma versión (`versionName 1.5.1`).

> No requiere configurar nada más: el job de release pide su propio permiso de escritura. Si tu organización bloquea los permisos de Actions, activa *Settings → Actions → General → Workflow permissions → Read and write permissions*.

### Carpetas en Android

En el APK, **Seleccionar carpeta del juego** y **Cambiar** (destino) abren el selector de carpetas del propio sistema («Usar esta carpeta»). La app no necesita el permiso «Acceso a todos los archivos»: solo accede a las carpetas que tú eliges, en el almacenamiento interno o en la tarjeta SD.

Para leer y escribir en esas carpetas el APK incluye un plugin nativo (`android-src/FolderPlugin.java`) que el workflow copia al proyecto de Android al compilar. Si no has elegido destino, la app lo pide la primera vez que guardas.

---

## Política y propósito

Este programa existe gracias al conocimiento que la comunidad de modding de PSP ha compartido durante años; **Pro Evolution Hub** reunió esos recursos y los puso en práctica para construir esta herramienta.

No es un producto: es una herramienta comunitaria, gratuita y sin fines de lucro.

- Cualquier recurso obtenido con este programa debe **compartirse de forma gratuita** con toda la comunidad.
- **No se tolera** su uso para meter recursos de la comunidad en juegos, parches o versiones con fines de lucro.
- Si mejoras algo, compártelo. Si encuentras un fallo, repórtalo.
- Al usarlo te comprometes a **dar crédito** a quien corresponda, **compartir los recursos gratis** y **no lucrar** con el trabajo ajeno.

Gracias por ser parte de esto y por mantener vivo el espíritu del modding libre en PSP.

**Pro Evolution Hub**

---

*Última actualización de la herramienta: 17 de diciembre de 2026.*
