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
- [Política y propósito](#política-y-propósito)

---

## Descargas

Descarga el archivo de tu plataforma desde la sección **Releases**:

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

Si la carpeta elegida contiene uno o varios juegos (sueltos o en subcarpetas), aparecen listados aquí junto con su carátula (`ICON0.PNG`) y su ruta. La herramienta no inventa ni añade ningún `UMD_DATA.BIN`: si el juego lo trae, lo incluye tal cual; si no lo trae, la imagen se crea sin él (PPSSPP y la PSP con firmware personalizado arrancan los juegos por su `PARAM.SFO`). Si el archivo existente parece pertenecer a otro juego distinto, se muestra un aviso, pero igualmente puedes elegirlo.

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

**¿Qué tan rápida es la compresión?**
La herramienta aprovecha varios núcleos del procesador a la vez y escribe el archivo en una sola pasada, además de comprobar el resultado en paralelo. En un teléfono o un PC con varios núcleos el proceso es mucho más rápido que antes. El archivo que se obtiene es un CSO o una ISO estándar, reconocida por PPSSPP y por la PSP. Mientras comprime, deja la app abierta y la pantalla encendida: el teléfono puede frenar el proceso si la app pasa a segundo plano.

**¿Qué permisos necesita en Android?**
Ninguno de almacenamiento. Al pulsar **Seleccionar carpeta del juego** o **Cambiar** (destino) se abre el selector de carpetas de Android («Usar esta carpeta») y la app solo accede a las carpetas que tú elijas, en el almacenamiento interno o en la tarjeta SD. Si no has elegido destino, te lo pide la primera vez que guardas. En Android 11 o superior el sistema no deja elegir como destino la raíz del almacenamiento ni `Download`: usa una subcarpeta.

**¿Se añade un `UMD_DATA.BIN` si el juego no lo tiene?**
No. La herramienta incluye el `UMD_DATA.BIN` solo si ya está en la carpeta del juego, y no crea uno nuevo. PPSSPP y la PSP con firmware personalizado arrancan los juegos por su `PARAM.SFO`.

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

*Última actualización de la herramienta: 19 de diciembre de 2026.*
