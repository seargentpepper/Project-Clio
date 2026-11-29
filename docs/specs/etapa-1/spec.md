# Especificación — Etapa 1: Navegación Real de Carpetas Markdown, Metadatos No Invasivos y Vigilancia en Tiempo Real

> **Cumplimiento SDD (Fases 2 y 3):** Este documento define exclusivamente comportamiento observable, historias de usuario, requisitos funcionales en sintaxis **EARS** con un único `SHALL` verificable por requisito, casos límite y criterios de aceptación medibles. No incluye nombres de librerías, clases ni rutas internas de código.

---

## 1. Contexto, Valor y Exclusiones (Respuestas de Fase 1)

- **Problema que resuelve:** Conectar el cascarón visual de escritorio creado en Etapa 0 con carpetas reales del explorador del sistema operativo llenas de subdirectorios y archivos Markdown (`.md`), interpretándolas en vivo como un árbol navegable sin imponer una "biblioteca cerrada", sin modificar los archivos del usuario al abrirlos y manteniéndose en perfecta armonía con ediciones externas y servicios de sincronización independientes (Google Drive, OneDrive y Syncthing).
- **Actores:**
  - *Autor / Investigador en escritorio:* Abre cualquier carpeta local creada en su explorador de archivos (con decenas de directorios anidados y archivos `.md`), navega su estructura, lee resúmenes y contenido de sus hojas, y crea, renombra o envía elementos a la papelera.
  - *Explorador de archivos y herramientas externas / servicios de sincronización:* Crean, editan, renombran o borran archivos `.md` y directorios fuera del control de Clio (incluyendo sincronizaciones de Google Drive, OneDrive y Syncthing).
- **Exclusiones explícitas (fuera de alcance en Etapa 1):**
  - Motor interactivo de edición Markdown XL y autoguardado al teclear (corresponde a Etapa 2; en Etapa 1 el lienzo central muestra la hoja seleccionada en lectura limpia).
  - Reordenamiento visual por arrastre (*drag-and-drop*), filtros inteligentes avanzados en interfaz y modo *Glue* multi-hoja (corresponde a Etapa 3).
  - Tablero de Corcho (*Corkboard*), Editor Dividido (*Split View*), Instantáneas (*Snapshots*) y *Darlings* (corresponde a Etapa 4).
  - Caché persistente en base de datos en disco (descartada por alcance real de proyectos; índice puro en memoria suficiente para cientos de hojas).
  - Creación automática obligatoria de una carpeta "Clio Library" al arrancar (el usuario elige siempre qué carpeta abrir).

---

## 2. Historias de Usuario

- **HU-101 (Carpeta real del explorador sin biblioteca cerrada):** Como autor que organiza sus propios directorios en Windows, quiero abrir cualquier carpeta con decenas de subdirectorios de archivos Markdown y verla interpretada al instante como árbol navegable sin que la aplicación altere ni cree archivos ocultos innecesarios en mis carpetas.
- **HU-102 (Convivencia total con el explorador y apps externas):** Como usuario que sincroniza sus carpetas mediante Google Drive, OneDrive o Syncthing y edita ocasionalmente desde otras aplicaciones, quiero que cualquier archivo o carpeta creado, editado, renombrado o borrado desde fuera aparezca actualizado automáticamente en pantalla sin perder cambios ni generar parpadeos.
- **HU-103 (Lectura segura de metadatos y tolerancia a fallos):** Como escritor con archivos Markdown previos (con o sin encabezados YAML, e incluso con cabeceras malformadas o archivos en la nube aún sin descargar), quiero poder abrir toda mi carpeta sin bloqueos ni sobrescrituras destructivas.
- **HU-104 (Gestión básica y reversible desde la app):** Como escritor, quiero crear nuevas carpetas u hojas Markdown, renombrarlas y enviarlas de forma segura a la papelera de reciclaje del sistema operativo, sabiendo que todo cambio se refleja directamente en mi explorador.
- **HU-105 (Continuidad inmediata al reabrir):** Como usuario recurrente, quiero que al volver a abrir la aplicación se cargue automáticamente la última carpeta con la que trabajé y pueda leer cualquier hoja con un solo clic.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-101` — Selección y apertura no invasiva de una carpeta local
- **Requisito EARS:** WHEN el usuario selecciona una carpeta local mediante el selector nativo del sistema operativo THEN el sistema SHALL cargar e indexar su jerarquía completa de subcarpetas y archivos Markdown sin modificar ni crear ningún archivo dentro de dicha carpeta.
- **Escenario principal:** Dado que el usuario abre por primera vez la aplicación sin carpeta activa y pulsa "Abrir carpeta…", cuando elige un directorio existente con 80 subcarpetas y archivos `.md` sin cabeceras YAML, entonces el árbol completo se despliega en el panel izquierdo y ningún archivo del directorio sufre modificaciones ni cambios de marca temporal.
- **Criterio de aceptación (`AC-101`):** Apertura verificada de un directorio real con subcarpetas anidadas, población completa del árbol y `0` escrituras o archivos ocultos nuevos creados sobre la carpeta abierta.

### `REQ-102` — Rendimiento de indexación en proyectos extensos
- **Requisito EARS:** WHEN el usuario abre una carpeta que contiene hasta 200 archivos Markdown distribuidos en múltiples directorios anidados THEN el sistema SHALL completar la indexación inicial en memoria y disponibilizar los resúmenes de hojas en menos de 300 milisegundos.
- **Escenario principal:** Dado un directorio de prueba con 200 archivos Markdown distribuidos en 40 subcarpetas anidadas, cuando se solicita su apertura, entonces la instantánea completa del árbol y los resúmenes queda disponible en menos de 300 ms sin bloquear la interfaz.
- **Criterio de aceptación (`AC-102`):** Medición automatizada de escaneo e indexación inicial de 200 archivos `.md` anidados estrictamente `< 300 ms`.

### `REQ-103` — Extracción no invasiva de título, extracto, palabras y metadatos
- **Requisito EARS:** WHEN el sistema indexa un archivo Markdown con o sin cabecera de metadatos YAML THEN el sistema SHALL derivar su título visible, un extracto plano de hasta 160 caracteres, el conteo exacto de palabras del cuerpo y las propiedades declaradas (meta de palabras, etiquetas, sinopsis y estado) sin alterar el archivo en disco.
- **Escenario principal:** Dado un archivo `.md` con cabecera YAML (`goal: 1500`, `keywords: [acto-1]`) y otro `.md` plano que inicia con `# Capítulo Uno`, cuando ambos son indexados, entonces la lista de hojas muestra sus títulos, extractos limpios de sintaxis, conteos tabulares de palabras y etiquetas sin haber escrito nada en el archivo plano.
- **Criterio de aceptación (`AC-103`):** Extracción verificada sobre archivos con YAML válido, archivos Markdown sin YAML y archivos vacíos, manteniendo intactos los bytes originales en disco.

### `REQ-104` — Apertura segura ante cabecera YAML malformada
- **Requisito EARS:** IF un archivo Markdown posee una cabecera YAML sintácticamente inválida THEN el sistema SHALL indexar su cuerpo de texto sin interrumpir la carga del proyecto ni sobrescribir el archivo original, marcando la hoja con un indicador discreto de metadatos dañados.
- **Escenario principal:** Dado un archivo `.md` cuyo bloque `---` fue editado externamente con indentación o sintaxis YAML rota, cuando se abre la carpeta o se selecciona la hoja, entonces el texto del documento sigue siendo legible, el archivo en disco permanece idéntico byte a byte y se muestra un aviso no bloqueante de metadatos malformados.
- **Criterio de aceptación (`AC-104`):** Prueba automatizada con YAML roto verificando cero errores fatales de indexación, preservación byte a byte del archivo y presencia del indicador de metadatos dañados.

### `REQ-105` — Exclusión de archivos ocultos, de sistema y temporales de sincronización
- **Requisito EARS:** WHILE el sistema escanea o vigila una carpeta abierta el sistema SHALL excluir directorios ocultos, directorios de control de versiones o dependencias y archivos temporales generados por el sistema operativo o servicios de sincronización externos (OneDrive, Google Drive y Syncthing).
- **Escenario principal:** Dado un proyecto sincronizado que contiene `.git/`, `.clio/`, `node_modules/`, `.stfolder/`, `.stignore`, `.DS_Store`, `desktop.ini`, `capitulo.md.tmp`, `capitulo.md.bak`, `.syncthing.capitulo.md.tmp` y artefactos temporales de Google Drive, cuando se indexa o vigila la carpeta, entonces ninguno de esos elementos aparece en el árbol ni en la lista de hojas.
- **Criterio de aceptación (`AC-105`):** Filtrado automatizado verificado para cada uno de los patrones ocultos, de sistema y de sincronización mencionados, tanto en escaneo inicial como en vigilancia en vivo.

### `REQ-106` — Detección no bloqueante de archivos virtuales en la nube
- **Requisito EARS:** IF un archivo Markdown dentro de la carpeta abierta corresponde a un marcador virtual sin bloques locales descargados en disco THEN el sistema SHALL catalogarlo como archivo remoto no descargado sin forzar su descarga ni bloquear el escaneo del resto de la carpeta.
- **Escenario principal:** Dado un directorio con archivos locales normales junto a un archivo marcado como solo en la nube (tamaño declarado sin bloques físicos asignados o atributo de archivo offline), cuando se indexa la carpeta, entonces todos los archivos locales cargan inmediatamente y el archivo virtual figura claramente marcado como pendiente en la nube.
- **Criterio de aceptación (`AC-106`):** Prueba automatizada simulando marcador virtual de nube verificando finalización inmediata sin bloqueo y estado explícito de archivo remoto no descargado.

### `REQ-107` — Sincronización reactiva ante cambios hechos fuera de la aplicación
- **Requisito EARS:** WHEN un archivo Markdown o subcarpeta se crea, modifica, renombra o elimina fuera de la aplicación dentro de la carpeta abierta THEN el sistema SHALL actualizar automáticamente el árbol de carpetas, los resúmenes de la lista de hojas y la vista de lectura activa en menos de 500 milisegundos tras estabilizarse el evento del sistema operativo.
- **Escenario principal:** Dado que el usuario tiene abierta una carpeta en la aplicación y desde el Explorador de Windows crea un nuevo archivo `.md`, edita el contenido de otro con un editor externo y renombra una subcarpeta, entonces en menos de 500 ms tras el debounce los cambios aparecen reflejados en pantalla sin recargar la ventana.
- **Criterio de aceptación (`AC-107`):** Verificación automatizada de creación, modificación, renombrado y eliminación externos reflejados en la proyección de estado en `< 500 ms` tras estabilización.

### `REQ-108` — Creación atómica de carpetas y hojas Markdown desde la interfaz sin eco duplicado
- **Requisito EARS:** WHEN el usuario crea una nueva carpeta o una nueva hoja Markdown dentro de la carpeta abierta THEN el sistema SHALL crear el elemento en disco de forma atómica validando que su ruta permanezca dentro de la carpeta raíz y suprimir el eco duplicado del observador del sistema de archivos.
- **Escenario principal:** Dado un directorio seleccionado en el panel izquierdo, cuando el usuario solicita crear una nueva hoja llamada "Escena 1", entonces el sistema escribe atómicamente `Escena 1.md` en disco, la selecciona de inmediato y el evento posterior del sistema operativo no duplica entradas ni provoca recargas innecesarias.
- **Criterio de aceptación (`AC-108`):** Creación atómica de carpeta y archivo `.md`, rechazo de nombres con traversal (`..`, separadores ilegales, bytes nulos) y ausencia de duplicados o recargas espurias por eco propio.

### `REQ-109` — Renombrado seguro de hojas y carpetas en disco
- **Requisito EARS:** WHEN el usuario renombra una hoja o carpeta existente desde la interfaz THEN el sistema SHALL renombrar el elemento real en disco validando el nuevo nombre contra colisiones y rutas fuera del espacio abierto, actualizando el árbol y la selección sin pérdida de datos.
- **Escenario principal:** Dado un archivo `borrador.md` abierto, cuando el usuario lo renombra a `capitulo-1.md`, entonces el archivo cambia de nombre en disco y sigue seleccionado; si intenta renombrarlo al nombre de otro archivo existente o usando `../fuera.md`, el sistema rechaza la operación conservando intacto el archivo original y mostrando un aviso discreto.
- **Criterio de aceptación (`AC-109`):** Renombrado válido verificado en disco e interfaz, y rechazo seguro sin pérdida de datos ante colisión de nombre o ruta inválida.

### `REQ-110` — Eliminación reversible mediante la Papelera del sistema operativo
- **Requisito EARS:** WHEN el usuario elimina una hoja o carpeta desde la interfaz THEN el sistema SHALL trasladar el elemento real a la papelera de reciclaje del sistema operativo y, si dicha operación falla, conservar intacto el elemento en disco notificando el fallo de forma discreta.
- **Escenario principal:** Dado un archivo `.md` o subcarpeta en la carpeta abierta, cuando el usuario elige eliminarlo, entonces desaparece del árbol y queda recuperable en la papelera del sistema operativo; si se simula un fallo de papelera, el elemento permanece en disco y aparece una notificación temporal no bloqueante.
- **Criterio de aceptación (`AC-110`):** Eliminación verificada vía papelera del SO (nunca borrado definitivo silencioso) y preservación íntegra en disco + aviso discreto ante fallo simulado de papelera.

### `REQ-111` — Respeto del orden manual por carpeta sin contaminación espontánea
- **Requisito EARS:** WHERE una carpeta contiene un archivo explícito de orden manual el sistema SHALL ordenar sus carpetas y hojas según esa lista añadiendo los elementos nuevos al final, y en ausencia de dicho archivo SHALL aplicar orden alfabético natural sin generar archivos de orden hasta que el usuario reordene manualmente.
- **Escenario principal:** Dado un directorio sin archivo de orden con `cap-2.md` y `cap-10.md`, se ordenan naturalmente (`cap-2.md` antes que `cap-10.md`) sin crear ningún archivo oculto; dado otro directorio que ya posee un archivo de orden explícito poniendo `epilogo.md` primero, la lista respeta ese orden exacto y ubica cualquier archivo nuevo al final.
- **Criterio de aceptación (`AC-111`):** Orden natural verificado en carpetas limpias con `0` archivos auxiliares creados, y respeto estricto del orden definido cuando existe un manifiesto previo.

### `REQ-112` — Persistencia de última carpeta abierta y vista de lectura inmediata de la hoja activa
- **Requisito EARS:** WHEN el usuario selecciona una hoja en la lista o relanza la aplicación tras haber trabajado en una carpeta válida THEN el sistema SHALL mostrar el contenido limpio de la hoja seleccionada en el lienzo central y reabrir automáticamente la última carpeta usada (o presentar el estado inicial de apertura si dicha carpeta ya no existe).
- **Escenario principal:** Dado que el usuario abrió una carpeta real, hace clic en una hoja y lee su contenido en el lienzo; al cerrar y reabrir la aplicación, esa misma carpeta vuelve a abrirse automáticamente. Si la carpeta fue movida o borrada mientras la aplicación estaba cerrada, la aplicación arranca limpia en menos de 500 ms ofreciendo "Abrir carpeta…".
- **Criterio de aceptación (`AC-112`):** Visualización fiel del cuerpo Markdown de la hoja seleccionada al hacer clic, reapertura automática de la última carpeta tras reinicio y recuperación limpia sin error bloqueante si la ruta previa desapareció.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Convivencia con Windows Defender / OneDrive / Google Drive / Syncthing:** Múltiples eventos de modificación consecutivos emitidos por el sistema operativo en ráfaga sobre el mismo archivo deben agruparse antes de notificar a la interfaz para evitar parpadeos o re-renders innecesarios.
- **Rutas Unicode y espacios:** Nombres de carpetas y archivos con acentos, eñes, espacios o alfabetos no latinos deben indexarse, abrirse, renombrarse y borrarse sin corrupción.
- **Retrocompatibilidad de preferencias:** La extensión de preferencias para recordar la última carpeta y carpetas recientes debe leer sin fallo archivos de preferencias previos generados en la Etapa 0.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

- *(vacío — todas las decisiones de alcance, exclusiones, no-invasión, sincronización externa, índice en memoria y permisos de diálogo quedaron resueltas en Fase 1).*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A, B, C y D de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los requisitos (`REQ-101` a `REQ-112`) utilizan sintaxis EARS válida con un único resultado `SHALL` testeable.
- [x] Ningún requisito ni sección contiene detalles de implementación (sin nombres de librerías, clases ni rutas internas de código).
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada requisito cuenta con escenario principal y criterio de aceptación medible (`AC-101` a `AC-112`).
- [x] Sonda de *grounding* ejecutada sobre `Clio.md`, `docs/contracts/`, `docs/error-taxonomy.md` y casos borde de `neo/scripts/icloud.test.js`.
