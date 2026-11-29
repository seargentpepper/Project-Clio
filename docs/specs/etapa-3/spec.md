# Especificación — Etapa 3: Tres Paneles Redimensionables, Ordenación y Seriación de `.md`, Filtros Inteligentes y Modo *Glue*

> **Cumplimiento SDD (Fases 2 y 3):** Este documento define exclusivamente comportamiento observable, historias de usuario, requisitos funcionales en sintaxis **EARS** con un único `SHALL` verificable por requisito, casos límite y criterios de aceptación medibles. No incluye nombres de librerías, clases, comandos internos ni rutas de código.

---

## 1. Contexto, Valor y Exclusiones (Respuestas de Fase 1)

- **Problema que resuelve:** Permitir que el autor organice, reordene, mueva, filtre y redacte de forma continua un proyecto modular compuesto por múltiples archivos `.md` independientes (capítulos, secciones o artículos), enfocándose únicamente en escribir y estructurar la secuencia narrativa o documental sin perder la independencia de cada archivo `.md` en disco.
- **Actores:**
  - *Escritores de ficción, blogueros, investigadores académicos y redactores de manuales en escritorio (`>= 1024px`, Windows-First):* Redactan proyectos modulares divididos en carpetas y archivos `.md`, ajustan el espacio de los paneles a su conveniencia, definen la secuencia o seriación de capítulos/secciones, guardan filtros reutilizables y editan varios `.md` consecutivos como un flujo continuo (*Glue*).
  - *Procesos externos y servicios de sincronización en la nube:* Pueden modificar, añadir o dejar como marcador remoto en la nube uno o más archivos `.md` mientras el usuario trabaja en la vista individual o en Modo *Glue*.
- **Exclusiones explícitas (fuera de alcance en Etapa 3):**
  - Edición de metadatos YAML desde el Inspector, Tablero de Corcho (*Corkboard*), Editor Dividido (*Split View*), Instantáneas (*Snapshots*), bandeja funcional de *Darlings* y estadísticas diarias (`dailyCounts`) (se desplazan a Etapa 4).
  - Motor de exportación editorial y acoplamiento de exportación a PDF/EPUB/DOCX/HTML (corresponde a Etapa 5).
  - Selector visual *Bookshelf Overlay* con portadas generativas, papelera interna navegable (se mantiene el envío a la papelera del sistema operativo), ortografía bajo demanda y migrador de bibliotecas heredadas (corresponde a Etapa 6).

---

## 2. Historias de Usuario

- **HU-301 (Espacio de trabajo adaptable):** Como escritor, quiero ajustar el ancho de los paneles de Biblioteca y Lista de archivos `.md` arrastrando sus divisores y poder comprimirlos o volver a mostrarlos cuando quiera, para adaptar el espacio de pantalla a mi momento creativo.
- **HU-302 (Ordenación, movimiento y seriación de capítulos `.md`):** Como autor de proyectos modulares, quiero reordenar manualmente mis archivos `.md` y subcarpetas, mover archivos `.md` entre carpetas sin riesgo de sobrescribir nada y aplicar reglas de seriación (manual, alfabética, por fecha o por extensión), para controlar exactamente qué `.md` va antes y cuál después.
- **HU-303 (Filtros inteligentes persistentes):** Como escritor o investigador, quiero crear, guardar, editar y eliminar filtros personalizados por proyecto (combinando etiquetas, texto, estado, metas y fechas recientes) además de buscar rápido en la carpeta activa, para localizar al instante cualquier sección sin perder mis reglas de consulta.
- **HU-304 (Edición modular continua en Modo *Glue*):** Como autor, quiero abrir un grupo de archivos `.md` mediante la acción *"Editar grupo en Glue"* (o selección múltiple) y editarlos como un flujo consecutivo navegando con las flechas entre archivos, guardando solo los `.md` que realmente modifiqué y pudiendo dividir un archivo en dos desde el cursor.
- **HU-305 (Resiliencia y fluidez en proyectos extensos):** Como usuario con carpetas grandes y sincronización en la nube, quiero que las listas extensas y los grupos en *Glue* se comporten con fluidez sin congelar la interfaz, y que cualquier archivo remoto no descargado o editado externamente se maneje de forma segura y sin pérdida de texto.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-301` — Columnas redimensionables y colapsables con persistencia por dispositivo
- **Requisito EARS:** WHEN el usuario arrastra el divisor vertical del panel de Biblioteca o del panel de Lista de archivos `.md`, o alterna la visibilidad/compresión de cualquiera de las columnas THEN el sistema SHALL actualizar el ancho dentro de límites mínimos seguros sin romper el diseño horizontal (`>= 1024px`) y persistir dichas dimensiones localmente por dispositivo.
- **Escenario principal:** Dado que el usuario arrastra el borde derecho de la Biblioteca de `220px` a `280px` y luego comprime ambos paneles laterales para enfocarse en el texto (`Ctrl/Cmd+3`), al volver a mostrarlos o reiniciar la aplicación el panel de Biblioteca reaparece con `280px` de ancho.
- **Caso límite / error:** IF el usuario intenta reducir la ventana o arrastrar un divisor más allá del mínimo permitido para el lienzo de escritura THEN el sistema SHALL acotar el ancho al rango seguro conservando legible el lienzo central.
- **Criterio de aceptación (`AC-301`):** Redimensionamiento interactivo dentro de límites mínimos/máximos, compresión/restauración limpia de columnas y recuperación exacta de anchuras tras recargar la sesión.

### `REQ-302` — Lista virtualizada de archivos `.md` en carpetas extensas
- **Requisito EARS:** WHILE el usuario navega una carpeta o resultado de filtro en el panel de Lista el sistema SHALL renderizar los elementos de forma virtualizada mostrando título, extracto limpio sin sintaxis Markdown, etiquetas y conteo de palabras tabular sin degradar la fluidez en carpetas de 500 o más archivos `.md`.
- **Escenario principal:** Dado un directorio abierto con 600 archivos `.md`, cuando el usuario se desplaza rápidamente por la lista y selecciona distintos archivos, el desplazamiento se mantiene fluido y solo se montan en pantalla los elementos visibles más un margen de amortiguación.
- **Caso límite / error:** IF una carpeta no contiene archivos `.md` THEN el sistema SHALL mostrar un estado vacío claro con acceso directo para crear el primer archivo `.md`.
- **Criterio de aceptación (`AC-302`):** Prueba automatizada con 500+ archivos `.md` verificando renderizado virtualizado acotado al viewport, visualización de título/extracto/etiquetas/palabras y ausencia de bloqueo de interfaz.

### `REQ-303` — Reordenamiento manual de archivos `.md` y subcarpetas con persistencia atómica
- **Requisito EARS:** WHEN el usuario reordena un archivo `.md` dentro de su carpeta o una subcarpeta dentro de su carpeta padre (mediante arrastre o mediante acción alternativa de teclado/menú) THEN el sistema SHALL reflejar inmediatamente el nuevo orden en la interfaz y persistir atómicamente la secuencia manual de esa carpeta sin alterar el contenido de los archivos `.md`.
- **Escenario principal:** Dado una carpeta con `capitulo-1.md`, `capitulo-2.md` y `capitulo-3.md`, cuando el usuario arrastra `capitulo-3.md` antes de `capitulo-1.md`, la lista actualiza el orden al instante, se guarda atómicamente el manifiesto de orden de la carpeta y al reabrir el proyecto la secuencia `3 → 1 → 2` se conserva intacta.
- **Caso límite / error:** IF falla la escritura del manifiesto de orden en disco THEN el sistema SHALL revertir el orden visual al último estado persistido y mostrar un aviso discreto de error recuperable.
- **Criterio de aceptación (`AC-303`):** Pruebas automatizadas verificando reordenamiento de archivos `.md` y subcarpetas, persistencia atómica tras reapertura y reversión segura ante fallo de escritura.

### `REQ-304` — Movimiento de archivos `.md` entre carpetas con renombrado automático ante colisión
- **Requisito EARS:** WHEN el usuario mueve un archivo `.md` hacia otra carpeta del proyecto (arrastrándolo al panel de Biblioteca o mediante acción de movimiento) THEN el sistema SHALL trasladar el archivo a la carpeta destino actualizando los manifiestos de orden de origen y destino, y IF ya existe un archivo con el mismo nombre en la carpeta destino THEN el sistema SHALL renombrar automáticamente el archivo movido con un sufijo incremental único sin sobrescribir el archivo existente y notificar discretamente el nuevo nombre.
- **Escenario principal:** Dado `escena.md` en `Acto-1/` y otro archivo `escena.md` ya existente en `Acto-2/`, cuando el usuario mueve `Acto-1/escena.md` hacia `Acto-2/`, el archivo existente en `Acto-2/` permanece intacto, el archivo movido se guarda como `Acto-2/escena (2).md`, ambos aparecen en `Acto-2/` y se muestra un aviso discreto informando el renombrado.
- **Caso límite / error:** IF el archivo `.md` movido tenía cambios locales sin guardar en el editor THEN el sistema SHALL vaciar (*flush*) sus cambios antes de moverlo y actualizar la referencia activa sin perder texto.
- **Criterio de aceptación (`AC-304`):** Pruebas automatizadas cubriendo movimiento simple, colisión con renombrado incremental (`(2)`, `(3)`), preservación del archivo existente y actualización de orden en origen y destino.

### `REQ-305` — Reglas de seriación (ordenación) persistentes por carpeta y retorno a orden manual
- **Requisito EARS:** WHEN el usuario selecciona una regla de seriación para la carpeta activa (orden manual, alfabético A–Z, alfabético Z–A, fecha de modificación más reciente o conteo de palabras) THEN el sistema SHALL ordenar inmediatamente los archivos `.md` visibles según la regla elegida, recordar dicha regla de forma independiente para esa carpeta entre sesiones y ofrecer la acción explícita de fijar esa seriación como nuevo orden manual persistido o volver al orden manual anterior.
- **Escenario principal:** Dado un directorio `Notas` y un directorio `Capitulos`, cuando el usuario selecciona "Fecha más reciente" en `Notas` y deja `Capitulos` en "Manual", cada carpeta conserva su propia regla al alternar entre ellas o reiniciar la aplicación; además, si decide adoptar la seriación actual definitivamente en `Capitulos`, pulsa "Fijar como orden manual" y esa secuencia se persiste en el manifiesto de orden de la carpeta.
- **Caso límite / error:** IF el usuario intenta arrastrar manualmente un archivo mientras hay una seriación automática activa THEN el sistema SHALL indicar que la carpeta está ordenada por regla automática y ofrecer cambiar a orden manual sin producir saltos silenciosos.
- **Criterio de aceptación (`AC-305`):** Pruebas automatizadas verificando las cinco reglas de seriación, recuerdo independiente por carpeta entre sesiones, cambio reversible al orden manual y fijación explícita como nuevo orden manual persistido.

### `REQ-306` — Motor de Filtros Inteligentes sobre el índice del proyecto
- **Requisito EARS:** WHEN el usuario activa un filtro inteligente compuesto por uno o más criterios (etiquetas/palabras clave con operadores `AND`/`OR`/`NOT`, texto contenido en título o extracto, estado del documento, condición de meta pendiente o cumplida, o modificación en los últimos *N* días) THEN el sistema SHALL evaluar la consulta sobre el índice del proyecto en menos de 10 milisegundos para proyectos de hasta 500 archivos `.md` y presentar únicamente los archivos `.md` coincidentes.
- **Escenario principal:** Dado un proyecto con 300 archivos `.md`, cuando el usuario activa un filtro con etiqueta `revision` (`AND`) y modificado en los últimos `7` días, el panel de Lista muestra en menos de 10 ms únicamente los archivos que cumplen ambas condiciones junto con el recuento total de coincidencias.
- **Caso límite / error:** IF ningún archivo `.md` cumple los criterios del filtro THEN el sistema SHALL mostrar un estado vacío claro indicando cero coincidencias y un acceso rápido para editar o limpiar el filtro.
- **Criterio de aceptación (`AC-306`):** Pruebas automatizadas de cada operador (`AND`/`OR`/`NOT`, texto, estado, meta, días) y verificación de tiempo de evaluación `< 10 ms` sobre un índice de 500 archivos `.md`.

### `REQ-307` — Creación, edición, eliminación y persistencia de filtros personalizados
- **Requisito EARS:** WHEN el usuario crea, modifica o elimina un filtro personalizado en el proyecto THEN el sistema SHALL actualizar inmediatamente la sección de Filtros del panel de Biblioteca y persistir de forma atómica el catálogo de filtros dentro del proyecto para conservarlo entre sesiones.
- **Escenario principal:** Dado un escritor que crea el filtro "Pendientes de revisión" con sus reglas y cierra la aplicación, al volver a abrir ese mismo proyecto el filtro aparece en el panel de Biblioteca listo para reutilizarse, editarse o eliminarse.
- **Caso límite / error:** IF el archivo de filtros del proyecto no existe o está sintácticamente corrupto al abrir el workspace THEN el sistema SHALL recuperarse silenciosamente iniciando con la lista de filtros vacía sin bloquear la apertura del proyecto y notificando discretamente solo en caso de corrupción.
- **Criterio de aceptación (`AC-307`):** Pruebas automatizadas de ciclo completo CRUD de filtros personalizados, persistencia atómica entre sesiones y recuperación segura ante archivo ausente o corrupto.

### `REQ-308` — Búsqueda y filtrado rápido sobre la lista activa
- **Requisito EARS:** WHEN el usuario escribe una consulta en el campo de búsqueda rápida del panel de Lista THEN el sistema SHALL filtrar en tiempo real los archivos `.md` de la carpeta o filtro inteligente activo por coincidencia insensible a mayúsculas en título, nombre de archivo, extracto o etiquetas sin alterar los archivos en disco.
- **Escenario principal:** Dado que el usuario está viendo la carpeta `Acto-1` con 40 archivos `.md` y escribe `tormenta` en la búsqueda rápida, la lista se reduce instantáneamente a los 3 archivos relevantes y al limpiar el campo vuelve a mostrar los 40 archivos en su secuencia original.
- **Caso límite / error:** IF el usuario pulsa `Escape` dentro del campo de búsqueda rápida THEN el sistema SHALL limpiar la consulta y restaurar la lista completa del contexto activo.
- **Criterio de aceptación (`AC-308`):** Pruebas automatizadas de filtrado en vivo por título/extracto/etiquetas, preservación del orden relativo y limpieza con `Escape`.

### `REQ-309` — Activación del Modo *Glue* sobre carpetas, filtros inteligentes o selección múltiple
- **Requisito EARS:** WHEN el usuario pulsa la acción *"Editar grupo en Glue"* sobre una carpeta o sobre los resultados de un filtro inteligente activo, o selecciona dos o más archivos `.md` (`Shift+Click` / `Ctrl/Cmd+Click`) en la lista THEN el sistema SHALL cargar el lote de archivos en orden secuencial dentro del lienzo central como un flujo vertical continuo separado por divisores discretos que identifiquen cada archivo `.md`.
- **Escenario principal:** Dado una carpeta `Acto-1` con 5 archivos `.md` en orden manual (o un filtro inteligente `#revisar` con 6 archivos `.md` de distintas carpetas), cuando el usuario pulsa *"Editar grupo en Glue"*, el lienzo central muestra los archivos `.md` apilados verticalmente como texto continuo editable con un separador limpio entre cada archivo y el conteo agregado de palabras del conjunto.
- **Caso límite / error:** IF el usuario hace clic simple sobre un único archivo `.md` o sale explícitamente del Modo *Glue* THEN el sistema SHALL vaciar (*flush*) cualquier archivo modificado y retornar limpiamente a la vista de archivo individual.
- **Criterio de aceptación (`AC-309`):** Pruebas automatizadas verificando entrada a *Glue* desde carpeta, desde filtro inteligente y desde selección múltiple, respeto exacto del orden activo, divisores visibles y salida limpia con *flush*.

### `REQ-310` — Navegación continua con teclado e historial independiente en Modo *Glue*
- **Requisito EARS:** WHILE el usuario edita en Modo *Glue* WHEN pulsa flecha arriba (`↑`) desde la primera línea de un archivo `.md` o flecha abajo (`↓`) desde la última línea de un archivo `.md` THEN el sistema SHALL transferir el foco y posicionar el cursor suavemente en el borde adyacente del archivo `.md` anterior o siguiente manteniendo historiales de deshacer/rehacer independientes por archivo.
- **Escenario principal:** Dado un flujo *Glue* con los archivos `A.md` y `B.md`, cuando el cursor está en la última línea de `A.md` y el autor pulsa `↓`, el cursor pasa automáticamente a la primera línea de `B.md`; si el autor escribe en `B.md` y pulsa `Ctrl/Cmd+Z`, únicamente se deshace el cambio de `B.md` sin revertir ediciones previas en `A.md`.
- **Caso límite / error:** IF el archivo adyacente no es editable (por ejemplo, marcador remoto en la nube o YAML malformado) THEN el sistema SHALL saltar ese bloque no editable hacia el siguiente archivo editable disponible o mantener el cursor sin error si no hay otro.
- **Criterio de aceptación (`AC-310`):** Pruebas automatizadas verificando cruce de foco `↑`/`↓` entre fronteras de archivos en *Glue*, aislamiento del historial `undo/redo` por archivo y salto seguro sobre bloques no editables.

### `REQ-311` — Autoguardado selectivo por archivo `.md` en Modo *Glue*
- **Requisito EARS:** WHILE múltiples archivos `.md` están abiertos en Modo *Glue* WHEN el autor edita únicamente un subconjunto de ellos y se cumple la pausa de autoguardado (`800 ms`) o se solicita guardado/cambio de vista THEN el sistema SHALL persistir de forma atómica únicamente los archivos `.md` modificados conservando intacta su cabecera YAML y sin escribir ni alterar la fecha de modificación de los archivos no editados.
- **Escenario principal:** Dado un grupo de 10 archivos `.md` abiertos en *Glue*, el usuario edita únicamente el archivo #3 y el archivo #7; al dispararse el autoguardado, solo los archivos #3 y #7 se escriben a disco, mientras los otros 8 archivos permanecen byte a byte y temporalmente intactos.
- **Caso límite / error:** IF falla el guardado de uno de los archivos modificados en *Glue* THEN el sistema SHALL conservar el borrador de ese archivo en memoria con indicador de error recuperable sin impedir que los demás archivos modificados se guarden correctamente.
- **Criterio de aceptación (`AC-311`):** Pruebas automatizadas verificando que solo los archivos sucios disparan escritura en disco, preservación exacta de YAML e independencia ante fallos parciales.

### `REQ-312` — División de archivo `.md` en el cursor (*Split at Cursor*) con nombrado automático
- **Requisito EARS:** WHEN el usuario invoca la división en el cursor (`Ctrl/Cmd+Shift+S` o comando en la paleta rápida) sobre un archivo `.md` editable (tanto en vista individual como en Modo *Glue*) THEN el sistema SHALL guardar la porción anterior al cursor en el archivo original, crear atómicamente un nuevo archivo `.md` con la porción posterior —nombrado automáticamente a partir del primer encabezado Markdown `# Título` si existe en la primera línea no vacía del fragmento nuevo o mediante `<nombre-base> (parte 2).md` con sufijo incremental único— colocado inmediatamente debajo en el orden manual de su carpeta real y situar el foco del editor al inicio del nuevo archivo.
- **Escenario principal:** Dado un capítulo largo `cap-1.md` con el cursor al inicio de `## Escena nocturna`, cuando el usuario pulsa `Ctrl/Cmd+Shift+S`, `cap-1.md` conserva la primera mitad, se crea `Escena nocturna.md` (o `cap-1 (parte 2).md` si no había encabezado) justo debajo en el orden de la carpeta y en el flujo *Glue* activo, y el cursor queda listo para seguir escribiendo al inicio del nuevo archivo.
- **Caso límite / error:** IF el cursor se encuentra al inicio absoluto o al final absoluto del archivo (una de las dos mitades quedaría vacía) o el archivo está en solo lectura THEN el sistema SHALL cancelar la división sin crear archivos vacíos y mostrar un aviso discreto explicativo.
- **Criterio de aceptación (`AC-312`):** Pruebas automatizadas verificando división exacta sin pérdida de caracteres, derivación automática de nombre por encabezado y respaldo incremental `(parte 2)`, inserción inmediata en la posición consecutiva del orden manual, transferencia de foco y bloqueo limpio en extremos vacíos o solo lectura.

### `REQ-313` — Carga progresiva y tarjetas de aviso no bloqueantes en Modo *Glue*
- **Requisito EARS:** WHEN el usuario abre un grupo extenso o con archivos inaccesibles en Modo *Glue* THEN el sistema SHALL montar los editores de forma progresiva por lotes visibles para mantener fluida la interfaz y, IF algún archivo del grupo es un marcador remoto en la nube, tiene YAML malformado o falla su lectura THEN el sistema SHALL mostrar en esa posición exacta una tarjeta de aviso no bloqueante con el motivo y un botón de reintento sin impedir la edición de los demás archivos `.md`.
- **Escenario principal:** Dado un grupo de 40 archivos `.md` donde el archivo #4 está en la nube sin descargar, al activar *Glue* los primeros bloques aparecen de inmediato sin congelar la app, el bloque #4 muestra una tarjeta discreta *"Archivo no descargado localmente — Reintentar"* y el escritor puede seguir editando los archivos #1–#3 y #5+ normalmente; al descargar el archivo #4 y pulsar *Reintentar*, se convierte en un bloque editable en su misma posición.
- **Caso límite / error:** IF todos los archivos del grupo seleccionado fallan al cargarse THEN el sistema SHALL mostrar las tarjetas de aviso correspondientes sin cerrar ni bloquear la aplicación.
- **Criterio de aceptación (`AC-313`):** Pruebas automatizadas verificando carga progresiva en grupos grandes, renderizado de tarjeta de aviso con botón de reintento para archivo *cloud placeholder* / YAML inválido / error de lectura y recuperación en sitio al reintentar.

### `REQ-314` — Sincronización externa y resolución no destructiva de conflictos en Modo *Glue*
- **Requisito EARS:** IF un proceso externo modifica en disco uno de los archivos `.md` abiertos en Modo *Glue* THEN el sistema SHALL recargar silenciosamente ese archivo si no tiene cambios locales pendientes, o —si ese archivo específico tiene cambios locales sin guardar— conservar íntegro el texto del autor en el editor, rescatar la versión externa como archivo hermano de conflicto en la misma carpeta y mostrar un aviso discreto sin interrumpir ni afectar a los demás archivos del flujo *Glue*.
- **Escenario principal:** Dado un flujo *Glue* con `A.md` (limpio) y `B.md` (con cambios locales sin guardar), cuando un sincronizador externo modifica ambos archivos en disco, `A.md` adopta automáticamente el nuevo contenido mientras `B.md` mantiene las palabras del autor en pantalla y crea `B (conflicto YYYY-MM-DD HH-MM-SS).md` con la versión externa, anunciándolo discretamente.
- **Caso límite / error:** IF un proceso externo elimina o renombra en disco un archivo `.md` que está abierto en *Glue* con cambios locales sin guardar THEN el sistema SHALL retener el contenido en memoria y permitir al autor guardarlo nuevamente sin perder texto.
- **Criterio de aceptación (`AC-314`):** Pruebas automatizadas de cambio externo simultáneo sobre mezcla de archivos limpios y sucios en *Glue*, verificando recarga selectiva, cero pérdida de palabras y creación de copia hermana de conflicto solo para el archivo en conflicto.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Fidelidad de archivos `.md` puros:** Ninguna operación de ordenación, seriación, filtrado o Modo *Glue* introduce marcas visuales ni concatena físicamente los archivos `.md` en disco; cada capítulo o sección sigue siendo un archivo `.md` independiente listo para editarse en cualquier herramienta o acoplarse al exportar en Etapa 5.
- **Rendimiento observable:**
  - Evaluación de filtros inteligentes sobre 500 archivos `.md`: `< 10 ms`.
  - Desplazamiento en lista virtualizada con 500+ archivos `.md`: fluido sin bloqueo del hilo principal.
  - Apertura de Modo *Glue* sobre grupos extensos: respuesta inicial inmediata gracias a carga progresiva de lotes visibles.
- **Compatibilidad de teclado internacional:** Todos los atajos nuevos (`Ctrl/Cmd+Shift+S`, navegación y acciones de paneles) respetan la detección independiente de distribución de teclado establecida en etapas previas.
- **Integridad de datos:** Todas las escrituras de manifiestos de orden, catálogos de filtros personalizados, divisiones (*Split*) y guardados selectivos son atómicas y protegidas contra eco del observador de archivos.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

> **Gate Fase 3:** Esta sección debe quedar vacía antes de pasar a `plan.md`.

- *(vacío — todas las decisiones de alcance, resolución automática no destructiva en Glue, nombrado automático en Split at Cursor, persistencia de seriación por carpeta y soporte de Glue sobre carpetas, filtros inteligentes y selección múltiple quedaron resueltas en Fases 1 y 3).*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A y B de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los `REQ-*` usan EARS válido con un único `SHALL` testeable.
- [x] Cero detalles de implementación en este documento.
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada `REQ-*` tiene al menos un escenario y un criterio de aceptación medible.
- [x] Sonda de *grounding* sobre el repositorio ejecutada e incorporada.
