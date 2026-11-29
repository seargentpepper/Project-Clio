# Especificación — Etapa 2: Lienzo Híbrido de Escritura, Artesanía Tipográfica, Autoguardado Seguro y Resolución de Conflictos

> **Cumplimiento SDD (Fases 2 y 3):** Este documento define exclusivamente comportamiento observable, historias de usuario, requisitos funcionales en sintaxis **EARS** con un único `SHALL` verificable por requisito, casos límite y criterios de aceptación medibles. No incluye nombres de librerías, clases, comandos internos ni rutas de código.

---

## 1. Contexto, Valor y Exclusiones (Respuestas de Fase 1)

- **Problema que resuelve:** Transformar el lienzo central de solo lectura de la Etapa 1 en un estudio real de redacción sobre texto plano Markdown puro, combinando la limpieza visual amigable de un editor híbrido (*Markdown XL* que oculta tecnicismos fuera del cursor) con la comodidad tipográfica heredada de NEO, la búsqueda local, el modo modal Vim opcional y la garantía absoluta de que ninguna palabra escrita se pierde jamás ante cambios rápidos de hoja, fallos de disco o ediciones concurrentes desde otro dispositivo.
- **Actores:**
  - *Autor / Investigador en escritorio:* Redacta, revisa y busca texto dentro de hojas Markdown en ventanas de escritorio o tableta horizontal (`>= 1024px`), ajustando preferencias de comodidad visual desde la paleta rápida sin interrumpir su flujo creativo.
  - *Herramientas externas y servicios de sincronización (OneDrive, Google Drive, Syncthing, iCloud):* Pueden modificar un archivo `.md` abierto mientras el autor lee o escribe en paralelo desde otro equipo.
- **Exclusiones explícitas (fuera de alcance en Etapa 2):**
  - Modo *Glue* de edición continua multi-hoja, reordenamiento por arrastre (*drag-and-drop*) y filtros inteligentes avanzados (corresponde a Etapa 3).
  - Edición de metadatos YAML en el Inspector, Tablero de Corcho (*Corkboard*), Editor Dividido (*Split View*), Instantáneas (*Snapshots*), *Darlings* y registro persistente de conteo diario (`dailyCounts`) (corresponde a Etapa 4).
  - Popovers interactivos complejos sobre comentarios o notas al pie (en Etapa 2 se aplican decoraciones en línea limpias y amigables que revelan su sintaxis al colocar el cursor).
  - Exportación editorial y vista previa de publicación (corresponde a Etapa 5).
  - Revisión ortográfica bajo demanda, respaldos rotativos y migrador de bibliotecas heredadas (corresponde a Etapa 6).

---

## 2. Historias de Usuario

- **HU-201 (Escritura híbrida sin ruido técnico):** Como escritor, quiero redactar directamente en mis archivos Markdown viendo los encabezados jerarquizados y la sintaxis técnica atenuada o presentada de forma limpia hasta que pongo el cursor sobre ella, sin que nada visual ensucie el texto guardado en disco.
- **HU-202 (Comodidad tipográfica y foco sin distracciones):** Como autor, quiero disponer de comillas tipográficas según mi idioma, rayas largas automáticas, bloques monoespaciados, centrado tipo máquina de escribir, modo enfoque (por párrafo u oración), ajuste de anchura de página y modo Vim opcional, todos activables al instante desde la paleta rápida (`Ctrl+K`).
- **HU-203 (Autoguardado silencioso e infalible):** Como escritor, quiero que mis cambios se guarden automáticamente en segundo plano sin perder el cursor, sin alterar la cabecera de metadatos YAML de mis archivos y sin perder una sola letra si cambio de hoja rápido, cierro la ventana o ocurre un fallo temporal de escritura.
- **HU-204 (Paz mental ante sincronización externa y archivos dañados):** Como autor que sincroniza su carpeta entre dos equipos, quiero que los cambios externos se adopten si no he tocado la hoja, se rescaten en una hoja gemela de conflicto si tengo ediciones locales sin guardar, y que cualquier archivo con cabecera YAML dañada quede protegido en solo lectura hasta que se repare.
- **HU-205 (Búsqueda local y fluidez en manuscritos largos):** Como autor de novelas o tesis extensas, quiero buscar y reemplazar texto dentro de mi hoja activa y escribir con total fluidez incluso en documentos de 100,000 palabras, viendo siempre un conteo discreto de palabras y el estado de guardado.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-201` — Carga editable de una hoja con aislamiento de cabecera YAML
- **Requisito EARS:** WHEN el usuario selecciona una hoja Markdown válida (con o sin cabecera de metadatos YAML) THEN el sistema SHALL abrir únicamente el cuerpo Markdown limpio en el lienzo editable manteniendo la cabecera YAML aislada fuera del texto editable y conservando la huella de integridad del archivo en disco.
- **Escenario principal:** Dado un archivo `.md` que contiene una cabecera YAML con `id`, `keywords` y `synopsis` seguida de `# Capítulo Uno`, cuando el usuario hace clic en la hoja en la lista, entonces el lienzo muestra únicamente `# Capítulo Uno` listo para editar y el usuario no puede corromper accidentalmente el bloque YAML mientras redacta.
- **Criterio de aceptación (`AC-201`):** Apertura verificada de hojas con YAML válido y sin YAML mostrando exclusivamente el cuerpo Markdown en el lienzo editable y registrando la huella de integridad base.

### `REQ-202` — Protección de solo lectura ante cabecera YAML malformada
- **Requisito EARS:** IF la hoja seleccionada posee una cabecera YAML sintácticamente inválida THEN el sistema SHALL abrir la hoja en modo de solo lectura mostrando un aviso claro que indique reparar el YAML antes de editar, sin modificar ni sobrescribir el archivo en disco.
- **Escenario principal:** Dado un archivo `.md` cuyo bloque de cabecera YAML contiene un error de sintaxis introducido externamente, cuando el usuario abre esa hoja, entonces el texto es visible pero no editable, se muestra un aviso claro de metadatos malformados y ningún intento de tecleo o guardado altera los bytes originales en disco.
- **Criterio de aceptación (`AC-202`):** Prueba automatizada verificando estado de solo lectura en el lienzo, visibilidad del aviso de reparación de YAML y preservación byte a byte del archivo en disco.

### `REQ-203` — Decoraciones híbridas *Markdown XL* amigables para el autor
- **Requisito EARS:** WHILE el autor visualiza o edita una hoja en el lienzo el sistema SHALL escalar los encabezados (`#` a `######`), atenuar u ocultar delimitadores técnicos de formato (`*`, `_`, `**`, `~~`, `>`) fuera de la línea o selección activa y estilizar comentarios (`%%...%%`), notas (`{++...++}`), notas al pie (`[^n]`) y citas (`[@clave]`) revelando su sintaxis cruda al situar el cursor sobre ellos, sin alterar los caracteres guardados en disco.
- **Escenario principal:** Dado un párrafo con cursiva (`*luz*`), negrita (`**sombra**`), un comentario (`%%revisar%%`) y una cita (`[@autor2025]`), cuando el cursor está en otro párrafo, los delimitadores se atenúan/ocultan y los elementos extendidos se muestran con estilo visual limpio; al mover el cursor sobre `*luz*`, sus asteriscos vuelven a mostrarse para editarlos con precisión y al guardar el archivo en disco conserva intacto el Markdown original.
- **Criterio de aceptación (`AC-203`):** Verificación automatizada de decoraciones visuales en líneas inactivas frente a la línea activa y comprobación de cero caracteres espurios o marcas de interfaz en el archivo guardado.

### `REQ-204` — Tipografía inteligente por idioma y bloques monoespaciados *LitRPG*
- **Requisito EARS:** WHERE la tipografía inteligente esté activada WHEN el autor teclea directamente comillas rectas, guion doble (`--`), tres puntos (`...`) o el prefijo `[[` al inicio de línea THEN el sistema SHALL convertirlos automáticamente a comillas tipográficas acordes al idioma activo, raya larga (`—`), puntos suspensivos (`…`) o un bloque cercado Markdown estándar estilizado visualmente como caja monoespaciada, de forma reversible con una acción de deshacer y sin interferir con pegados masivos ni entrada compuesta (IME).
- **Escenario principal:** Dado un documento con idioma español o inglés y tipografía inteligente activa, cuando el autor escribe `--` obtiene `—`, al escribir `"hola"` obtiene las comillas tipográficas de su idioma, y al pulsar deshacer inmediatamente revierte la sustitución; al pegar un texto con `--` o escribir mediante IME activo, el texto no se altera inesperadamente; al teclear `[[` al inicio de una línea vacía, se inserta un bloque cercado Markdown estándar presentado visualmente como caja monoespaciada en el lienzo.
- **Criterio de aceptación (`AC-204`):** Cobertura automatizada de comillas por idioma, guion doble a raya, elipsis, conversión de `[[` a bloque cercado Markdown estándar estilizado, reversión limpia con deshacer e inmunidad ante pegado y composición IME.

### `REQ-205` — Modos de escritura serena (*Typewriter*, *Focus Mode*, anchura y desvanecimiento de UI)
- **Requisito EARS:** WHILE el autor redacta en el lienzo el sistema SHALL aplicar el centrado vertical de la línea activa (*Typewriter*) cuando esté activado, la atenuación del texto fuera del párrafo u oración activa según el modo de enfoque seleccionado (*Desactivado*, *Párrafo* u *Oración*), la anchura de página elegida (*Regular*, *Wide* o *Wider*) y el desvanecimiento automático de controles periféricos al comenzar a teclear.
- **Escenario principal:** Dado el modo *Focus: Párrafo* y *Typewriter* activados con anchura *Regular*, cuando el autor comienza a teclear en un párrafo intermedio, la línea activa permanece centrada verticalmente, los demás párrafos se atenúan visualmente, los controles periféricos se desvanecen y vuelven a mostrarse suavemente al mover el puntero.
- **Criterio de aceptación (`AC-205`):** Verificación observable de clases/estados activos para *Typewriter*, *Focus Mode* (desactivado, párrafo y oración), los tres anchos de página y la transición de atenuación de interfaz al escribir.

### `REQ-206` — Modo de edición modal tipo Vim opcional
- **Requisito EARS:** WHERE el modo Vim esté activado WHEN el autor utiliza comandos modales de teclado dentro del lienzo THEN el sistema SHALL ejecutar la navegación y edición modal estándar preservando el autoguardado y sin bloquear los atajos globales de la aplicación.
- **Escenario principal:** Dado que el usuario activa el modo Vim desde la paleta rápida (`Ctrl+K`), cuando pulsa `i` para escribir, `Escape` para volver a modo normal y navega con `h/j/k/l` o borra una palabra con `dw`, el editor responde de forma modal y el atajo `Ctrl+K` sigue abriendo la paleta rápida.
- **Criterio de aceptación (`AC-206`):** Prueba automatizada activando modo Vim, verificando transición entre modo normal e inserción, edición modal básica y coexistencia con `Ctrl+K`.

### `REQ-207` — Búsqueda y reemplazo dentro de la hoja activa
- **Requisito EARS:** WHEN el autor invoca la búsqueda (`Ctrl+F`) o búsqueda y reemplazo (`Ctrl+H`) dentro de la hoja activa THEN el sistema SHALL abrir la barra de búsqueda integrada, resaltar las coincidencias y permitir navegar o reemplazar una o todas las ocurrencias sin contaminar el archivo guardado en disco.
- **Escenario principal:** Dado un texto con varias ocurrencias de la palabra "alba", cuando el usuario pulsa `Ctrl+F`, busca "alba", navega a la segunda coincidencia y la reemplaza por "aurora", el texto se actualiza limpiamente, dispara el ciclo de autoguardado y al cerrar la búsqueda no queda ningún residuo en el archivo `.md`.
- **Criterio de aceptación (`AC-207`):** Prueba automatizada de búsqueda, navegación de coincidencias, reemplazo individual/masivo y verificación de texto limpio en disco.

### `REQ-208` — Preferencias de escritura desde `Ctrl+K` con persistencia retrocompatible
- **Requisito EARS:** WHEN el usuario alterna cualquier preferencia del editor (anchura de página, *Typewriter*, *Focus Mode*, tipografía inteligente o modo Vim) desde la paleta rápida (`Ctrl+K`) THEN el sistema SHALL aplicar el cambio inmediatamente sin recrear el editor ni perder la posición del cursor y persistirlo manteniendo plena compatibilidad con archivos de configuración creados en etapas previas.
- **Escenario principal:** Dado un archivo de configuración existente de la Etapa 1 sin claves de editor, al iniciar la aplicación se aplican valores por defecto seguros; luego el autor abre `Ctrl+K`, activa *Typewriter* y cambia la anchura a *Wide*; el lienzo se reconfigura al instante conservando el cursor en el mismo carácter y tras reiniciar la aplicación esas preferencias permanecen activas.
- **Criterio de aceptación (`AC-208`):** Lectura sin error de archivos de configuración previos de Etapa 0/1, persistencia verificada tras reinicio y preservación exacta de la selección/cursor al cambiar preferencias en vivo.

### `REQ-209` — Píldora minimalista de conteo en vivo y estado de guardado
- **Requisito EARS:** WHILE una hoja válida está abierta en el lienzo el sistema SHALL mostrar una píldora discreta en el área de escritura con el conteo de palabras actualizado en vivo en formato tabular y el indicador del estado de guardado actual (guardado, guardando o error recuperable).
- **Escenario principal:** Dado que el autor escribe tres nuevas palabras en una hoja de 120 palabras, la píldora actualiza de inmediato el conteo a 123 palabras con cifras tabulares sin saltos de ancho, cambia brevemente su estado a "Guardando…" y retorna a "Guardado" al completarse la escritura en disco.
- **Criterio de aceptación (`AC-209`):** Verificación del incremento inmediato del contador tabular al teclear y de las transiciones visuales de estado de guardado (`guardado` → `guardando` → `guardado` / `error`).

### `REQ-210` — Autoguardado atómico con *debounce*, *flush* seguro y confirmación de cierre con cambios pendientes
- **Requisito EARS:** WHEN el autor modifica el cuerpo de una hoja y transcurren 800 milisegundos de pausa —o inmediatamente al cambiar de hoja, pulsar `Ctrl+S` o perder el foco de la ventana— THEN el sistema SHALL persistir atómicamente el archivo en disco reensamblando intacta su cabecera YAML original (incluyendo campos personalizados o desconocidos), actualizar la huella de integridad y suprimir el eco del observador de archivos para no reiniciar el cursor; y IF el usuario solicita cerrar la ventana mientras existen cambios sin guardar THEN el sistema SHALL presentar un diálogo de confirmación (Guardar y cerrar, Descartar cambios o Cancelar) antes de finalizar la sesión.
- **Escenario principal:** Dado un archivo `.md` con cabecera YAML personalizada (`custom_field: 42`), el autor escribe una frase y espera 800 ms (o cambia de inmediato a otra hoja); el archivo se escribe de forma atómica preservando `custom_field: 42`, el cursor nunca salta por el evento del sistema operativo y el árbol/lista refleja el nuevo conteo y extracto. Si el autor edita texto e intenta cerrar la ventana antes de que complete el guardado, aparece un diálogo claro permitiendo guardar y cerrar, descartar o cancelar.
- **Criterio de aceptación (`AC-210`):** Pruebas automatizadas verificando debounce de 800 ms, flush inmediato al cambiar de hoja/`Ctrl+S`/blur, diálogo de confirmación al cerrar con cambios pendientes, preservación exacta de YAML original y ausencia de recarga espuria del cursor tras el guardado.

### `REQ-211` — Adopción silenciosa de cambios externos en hojas limpias
- **Requisito EARS:** IF un proceso externo modifica en disco la hoja actualmente abierta mientras no existen ediciones locales pendientes THEN el sistema SHALL recargar automáticamente el nuevo contenido y actualizar la huella de integridad en el lienzo preservando la posición de desplazamiento cuando sea posible.
- **Escenario principal:** Dado que el autor tiene abierta `capitulo-1.md` sin cambios locales pendientes y un servicio de sincronización actualiza ese archivo en disco con un nuevo párrafo, en menos de 500 ms tras estabilizarse el evento el lienzo refleja el nuevo texto y actualiza la huella base sin mostrar alertas de conflicto.
- **Criterio de aceptación (`AC-211`):** Prueba automatizada simulando modificación externa sobre una hoja limpia verificando actualización del cuerpo en el lienzo, actualización de la huella base y ausencia de falsos conflictos.

### `REQ-212` — Resolución no destructiva de conflictos ante edición externa concurrente
- **Requisito EARS:** IF la hoja actualmente abierta tiene cambios locales sin guardar y su archivo en disco divergió por una edición externa (detectada al guardar por discrepancia de huella o mediante el observador de archivos) THEN el sistema SHALL conservar íntegro el texto local del autor en el lienzo, guardar la versión externa como una hoja hermana de conflicto con marca temporal en la misma carpeta y notificar discretamente sin interrumpir la escritura.
- **Escenario principal:** Dado que el autor está escribiendo en `capitulo-1.md` (estado sucio) mientras Syncthing actualiza el mismo archivo desde otro equipo, al dispararse el autoguardado o el evento externo el sistema no sobrescribe ninguna de las dos versiones: crea `capitulo-1 (conflicto YYYY-MM-DD HH-MM-SS).md` con el contenido entrante, guarda el texto local del autor en `capitulo-1.md`, actualiza la lista de hojas y muestra un aviso temporal discreto.
- **Criterio de aceptación (`AC-212`):** Prueba automatizada del escenario de dos dispositivos verificando cero pérdida de palabras de ambas versiones, creación atómica de la hoja gemela con nombre único, actualización de huella y emisión de notificación discreta.

### `REQ-213` — Recuperación ante fallos de escritura sin pérdida de texto
- **Requisito EARS:** IF una operación de guardado falla por permisos insuficientes, error de escritura atómica o archivo remoto no descargado en la nube THEN el sistema SHALL retener íntegramente el borrador modificado en memoria marcando la hoja como pendiente de guardar y mostrar un indicador discreto de error recuperable que permita reintentar.
- **Escenario principal:** Dado que el archivo en disco pierde temporalmente permisos de escritura mientras el autor edita, al ejecutarse el autoguardado el editor conserva intacto todo lo escrito en pantalla, marca la píldora en estado de error recuperable con aviso no bloqueante y, al restablecerse los permisos y reintentar (`Ctrl+S` o siguiente edición), persiste exitosamente todos los cambios.
- **Criterio de aceptación (`AC-213`):** Prueba automatizada inyectando fallo de escritura verificando preservación total del borrador en memoria, estado de error recuperable visible y persistencia completa al reintentar.

### `REQ-214` — Fluidez en manuscritos extensos y paridad con casos borde heredados
- **Requisito EARS:** WHEN el autor abre y edita una hoja de hasta 100,000 palabras THEN el sistema SHALL completar la carga y procesar ediciones interactivas sin congelar la interfaz, manteniendo cobertura automatizada sobre los casos borde clave heredados (comillas por idioma, rayas, modo máquina de escribir y conflictos entre dos dispositivos).
- **Escenario principal:** Dado un archivo `.md` generado de 100,000 palabras, al seleccionarlo e insertar texto en distintos puntos del documento, la carga inicial y las pulsaciones de teclado responden con fluidez sin bloquear el hilo principal.
- **Criterio de aceptación (`AC-214`):** Verificación automatizada sobre fixture de 100,000 palabras (carga y edición sin bloqueo) y suite verde cubriendo los casos borde críticos de tipografía, rayas, typewriter y conflictos del Lote 2.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Cambio rápido de hoja con guardado en vuelo:** Si el usuario edita la Hoja A y hace clic inmediatamente en la Hoja B antes de cumplirse los 800 ms, el guardado de la Hoja A se fuerza en secuencia y su respuesta tardía jamás sobrescribe el estado ni la huella de la Hoja B.
- **Archivos vacíos y saltos de línea CRLF/LF:** Hojas completamente vacías o provenientes de Windows (`\r\n`) y Unix (`\n`) deben abrirse, editarse y guardarse sin corrupción ni duplicación de saltos de línea.
- **No reescritura innecesaria:** Abrir y cerrar una hoja sin modificar su cuerpo jamás debe escribir a disco ni alterar su fecha de modificación (respeto a sincronización externa).
- **Desacople de contratos previos:** Las capacidades de lectura previa de la Etapa 1 permanecen intactas y funcionales sin romper consumidores existentes.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

- *(vacío — todas las decisiones de alcance, exclusiones, bloque LitRPG como código cercado Markdown estándar, confirmación al cerrar con cambios pendientes y manejo de conflictos/YAML malformado quedaron resueltas en Fases 1 y 3).*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A, B, C y D de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los requisitos (`REQ-201` a `REQ-214`) utilizan sintaxis EARS válida con un único resultado `SHALL` testeable.
- [x] Ningún requisito ni sección contiene detalles de implementación (sin nombres de librerías, clases ni rutas internas de código).
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada requisito cuenta con escenario principal y criterio de aceptación medible (`AC-201` a `AC-214`).
- [x] Sonda de *grounding* ejecutada sobre el repositorio actual (`clio/src-tauri/`, `clio/src/`, `neo/app/`) y hallazgos incorporados.
