# Proyecto Clio — Documento Ejecutivo y Guía Técnica de Transformación

## 1. Visión Ejecutiva e Intenciones del Proyecto

**Clio** es un estudio de escritura local, gratuito, de código abierto y multiplataforma (Windows, macOS y Linux), concebido tanto para autores de ficción como para investigadores académicos y ensayistas.

El proyecto parte de **NEO** como semilla conceptual, estética y de respeto al autor, pero transforma por completo su arquitectura para alcanzar el flujo organizativo y editorial de **Ulysses** enriquecido con las piezas estructurales más valiosas de **Scrivener**, sobre una base nativa en **Tauri v2 + Rust** en lugar de Electron.

### La fórmula de diseño: 94% Ulysses + 3% Scrivener + 3% Esencia NEO
- **94% Ulysses:** Arquitectura clásica de tres paneles colapsables más inspector derecho, escritura en texto plano con estética híbrida tipo *Markdown XL*, concatenación fluida de múltiples hojas (*Glue*), filtros inteligentes sobre un índice rápido y separación total entre redacción y maquetación mediante hojas de estilo.
- **3% Scrivener:** Vista de tablero de tarjetas (*Corkboard*) alimentada por sinopsis en metadatos, editor dividido (*Split View*) para consulta o redacción paralela e instantáneas locales de versión (*Snapshots*).
- **3% Esencia NEO:** Cero interrupciones a mitad de una oración (ortografía bajo demanda, controles que desaparecen al escribir), microtipografía cuidada y la regla inquebrantable de que **ninguna palabra escrita se pierde jamás** (*Darlings*, escrituras atómicas y resolución no destructiva de conflictos de sincronización).

---

## 2. Posicionamiento y Alcance Funcional

| Dimensión | NEO (Estado actual en `/neo`) | Ulysses (Referente funcional) | Clio (Objetivo de transformación) |
| :--- | :--- | :--- | :--- |
| **Contenedor y Backend** | Electron (`main.js` + `preload.js` + workers Node). | Nativo exclusivo del ecosistema Apple. | **Tauri v2 + Rust** (*Windows-First*, compatible Linux/macOS) en `clio/src-tauri/`. |
| **Arquitectura Frontend** | 22 scripts en ámbito global compartido (`app/*.js`) sin bundler. | Vistas nativas Cocoa/UIKit de tres columnas. | **Vite + TypeScript + React 19 + Tailwind v4** (paneles *unslopped*) + **CodeMirror 6** (lienzo) en `clio/src/`. |
| **Interfaz principal** | Dos vistas aisladas (`#bookshelf-view` y `#editor-view` con `#tabs` abajo). | Biblioteca → Lista de hojas → Editor + Inspector lateral. | **Desktop / Horizontal (`>= 1024px`)**: barra unificada 44 px + 3 paneles colapsables + Inspector + `Ctrl+K` (`cmdk`). |
| **Formato en disco** | Capítulos en HTML (`chapters/<id>.html`) y `book.json`. | Paquetes propietarios cerrados en biblioteca interna. | **Markdown puro (`.md`)** con cabecera **YAML** + `.order.json` por carpeta. |
| **Motor de escritura** | `contenteditable` sobre nodos `<p>` mutados manualmente. | Texto plano con decoraciones *Markdown XL*. | **CodeMirror 6** con decoraciones híbridas, píldoras y *Glue* multi-hoja. |
| **Motor de publicación** | Generación en JS + impresión oculta en Chromium (`Paged.js`). | Motor ULSS propio hacia PDF, EPUB y DOCX. | **Typst + Hayagriva (CSL)** embebido en Rust + sidecar **Pandoc**. |

---

## 3. Stack Tecnológico Oficial (Librerías Seleccionadas)

### A. Backend Nativo en Rust (`clio/src-tauri/`)

| Categoría | Crates / Plugins seleccionados | Rol técnico en Clio y qué sustituye de NEO |
| :--- | :--- | :--- |
| **Núcleo y Puente** | `tauri` (v2), `tauri-specta`, `specta`, `tokio`, `serde`, `serde_json`, `thiserror` | Contenedor de ventana nativa sin bordes (`decorations: false`), comandos IPC asíncronos con autogeneración de tipos TS; sustituye Electron (`main.js` y `preload.js`). |
| **Plugins del Sistema** | `tauri-plugin-dialog`, `tauri-plugin-shell`, `tauri-plugin-window-state`, `tauri-plugin-clipboard-manager` | Diálogos nativos de apertura/exportación, ejecución controlada de sidecars externos, persistencia de geometría de ventana y portapapeles. |
| **Persistencia Segura** | `tempfile`, `trash`, `sha2`, `ulid` | Escritura atómica durable (`NamedTempFile` + `sync_all` + renombrado, replicando `writeFileDurable`), envío seguro a papelera del sistema (`book:delete`) y huellas SHA-256 contra conflictos. |
| **Markdown y Metadatos** | `pulldown-cmark`, `serde_yml` (con divisor rápido de bloque `---`) | Separación exacta entre cabecera YAML y cuerpo Markdown, extracción de títulos/extractos/citas y preprocesamiento sintáctico previo a exportar. |
| **Vigilancia e Índice** | `notify`, `notify-debouncer-full`, `dashmap`, `rusqlite`, `unicode-segmentation` | Escucha en tiempo real de cambios externos en carpetas, índice concurrente en memoria con caché SQLite descartable para arranque instantáneo y conteo exacto de palabras multilingüe. |
| **Versionado y Diffs** | `similar`, `chrono` | Motor diferencial en Rust para comparar versiones en *Snapshots* y etiquetado temporal UTC equivalente al sistema actual de instantáneas de NEO. |
| **Maquetación PDF y APA** | `typst`, `typst-pdf`, `hayagriva` | Compilación nativa en milisegundos de novelas editoriales y artículos académicos (APA 7, MLA, Chicago) con procesamiento oficial **CSL** y archivos `.bib`, eliminando `print/paged.polyfill.js`. |
| **EPUB, DOCX y Respaldos** | `epub-builder`, `zip` + binario sidecar **Pandoc** | Generación directa de EPUB 3 validados, respaldos diarios comprimidos en segundo plano (reemplaza `backup-worker.js`) y conversión a DOCX con `--reference-doc`. |
| **Ortografía y Secretos** | `spellbook`, `keyring` | Corrector compatible con los diccionarios Hunspell `.aff/.dic` de `neo/dictionaries/` ejecutado en Rust nativo (elimina `spell-worker.js` WASM) y llavero seguro del sistema operativo. |

### B. Frontend Modular (`clio/src/`)

| Categoría | Paquetes / Librerías seleccionadas | Rol técnico en Clio y qué sustituye de NEO |
| :--- | :--- | :--- |
| **Build y Lenguaje** | `vite`, `typescript`, `@tailwindcss/vite` (Tailwind CSS v4) | Empaquetado instantáneo con tokens propios anti-slop (`UI-Skills.md`), sustituyendo las 25 etiquetas `<script>` y `scripts/app-files.js`. |
| **UI de Paneles y Primitivas** | `react` (v19), `zustand` (estado ligero), primitivas accesibles (`shadcn/ui` customizado / Radix / Base UI), `sonner`, `cmdk` | Interfaz estilo Apple/Ulysses para Windows/Linux: paneles silenciosos de 1 px, avisos discretos (`sonner`) y paleta Spotlight `Ctrl+K` (`cmdk`). |
| **Puente Nativo** | `@tauri-apps/api` + bindings generados por `tauri-specta` | Cliente único encapsulado en `ClioBridge` que reemplaza todas las llamadas directas a `window.neo`. |
| **Núcleo del Editor** | `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language`, `@codemirror/lang-markdown`, `@lezer/markdown` | Lienzo de texto plano de alto rendimiento capaz de mover manuscritos de más de 100,000 palabras; reemplaza `app/editor.js`, `app/typing.js` y `app/paragraphs.js`. |
| **Extensiones de Edición** | `@codemirror/search`, `@codemirror/merge`, `@replit/codemirror-vim` | Búsqueda/reemplazo nativo en el buffer (reemplaza `app/find.js`), comparación visual de *Snapshots* y modo Vim completo (reemplaza `app/vim.js`). |
| **Listas y Arrastre** | `@tanstack/react-virtual`, `@dnd-kit/core` + `@dnd-kit/sortable` | Virtualización fluida en carpetas con cientos de hojas y reordenamiento *drag-and-drop* en árbol de grupos, lista de hojas y tarjetas del *Corkboard*. |
| **Fuentes, Iconos y Visor** | `@fontsource-variable/inter` + fuentes OFL de `neo/fonts/`, `lucide-react`, `pdfjs-dist` | Estética tipo macOS sin fuentes propietarias de Apple, contadores `tabular-nums` sin animaciones superfluas, iconografía uniforme y visor PDF. |

---

## 4. Decisiones Clave de Arquitectura y Código

1. **Eliminación total de IPC síncrono y ámbito global compartido:**
   En NEO, `preload.js` utiliza llamadas bloqueantes `ipcRenderer.sendSync` (`i18n:get`, `paper:get`, `pressHold:get`, `app:packaged`) que `app/core.js` ejecuta durante la carga síncrona de scripts. Dado que Tauri v2 es estrictamente asíncrono, Clio centraliza el arranque en una única llamada inicial `app_bootstrap` antes de montar la interfaz: Rust entrega en un solo paquete idioma activo, diccionario traducido, plataforma, preferencias de apariencia y última biblioteca abierta.
2. **Frontera limpia entre UI declarativa (`React 19`) y Lienzo imperativo (`CodeMirror 6`), con alcance Desktop Horizontal:**
   `React 19` + `zustand` gobiernan la barra superior unificada de 44 px (botones de ventana a la derecha en Windows/Linux, semáforo exclusivo en macOS), los paneles laterales, la paleta `cmdk` y el Inspector. La instancia de `CodeMirror 6` nunca se recrea por re-renders de React: vive aislada en un contenedor imperativo y se comunica mediante transacciones (`EditorState` / `dispatch`). Por decisión de foco actual, solo se soporta **Desktop y Tablet Horizontal (`>= 1024px`)**, dejando vistas móviles/verticales diferidas en `docs/debt-register.md` (`DEBT-001`).
3. **Aislamiento del bloque YAML Frontmatter respecto al buffer de escritura:**
   Cuando Rust lee una hoja `.md`, separa la cabecera YAML del cuerpo Markdown. CodeMirror recibe únicamente el cuerpo de texto limpio para que el autor jamás rompa por accidente la sintaxis de metadatos mientras redacta. El Inspector y el *Corkboard* mutan el objeto tipado de metadatos en el store, y el backend en Rust vuelve a ensamblar `YAML + Cuerpo` de forma atómica al persistir.
4. **Identidad estable de hojas más orden explícito por carpeta:**
   Cada hoja mantiene un identificador corto inmutable (`id` en su frontmatter) mientras cada carpeta conserva un archivo discreto `.order.json` con la secuencia manual de sus hijos. Así, renombrar un archivo desde el explorador del sistema o mover tarjetas en el *Corkboard* nunca deja huérfanos sus *Snapshots*, sus recortes en *Darlings* ni las pestañas abiertas en *Split View*.
5. **Inmunidad ante bucles del File Watcher (*Write Fingerprints*) y conflictos seguros:**
   Para evitar que el autoguardado de Clio dispare un evento de `notify` que recargue el documento sobre el cursor activo, el servicio de escritura en Rust registra en memoria la huella `{ruta, sha256, instante}` de cada guardado propio e ignora eventos del sistema operativo que coincidan con dicha huella. Si llega un cambio externo legítimo (por ejemplo, desde Syncthing o iCloud) sobre una hoja con cambios locales pendientes, se aplica la regla de oro de NEO: jamás gana el último en sobrescribir; se conserva el texto en pantalla y la versión entrante se guarda al lado como hoja de conflicto anunciada discretamente.
6. **Arquitectura de *Stacked Sheet Views* para el Modo *Glue*:**
   En lugar de concatenar cadenas de varios archivos en un único buffer gigante (lo que corrompería el historial `undo/redo` individual y complicaría el guardado parcial), el Modo *Glue* monta instancias ligeras coordinadas de CodeMirror apiladas verticalmente dentro de un contenedor común: un coordinador de foco transfiere el cursor de forma transparente al cruzar el borde superior/inferior con las flechas del teclado, unifica el conteo de selección y despacha guardados independientes por `sheet_id`.
7. **Cero contaminación de marcado visual en los archivos:**
   Siguiendo la directriz original de NEO, ninguna marca efímera de interfaz (resaltados de búsqueda, errores ortográficos, atenuación de modo enfoque, píldoras plegadas de notas o fantasmas de sinopsis) modifica el texto del documento; todo vive en capas `DecorationSet` y `WidgetType` de CodeMirror 6.

---

## 5. Anatomía de la Evolución del Frontend: De NEO hacia Ulysses-like

Hoy la interfaz de NEO (`neo/index.html` + `neo/styles.css` + `neo/app/`) está pensada para **un libro abierto a la vez** sobre una hoja centrada con pestañas excluyentes abajo. La transición hacia una experiencia estilo **Ulysses** no desecha la serenidad visual de NEO, sino que **redistribuye espacialmente sus piezas** en cuatro columnas colapsables más dos capas flotantes:

### Mapa directo de mutación de contenedores y módulos

| Pieza actual en NEO (`index.html` / `app/*.js`) | Limitación actual frente al objetivo | Destino exacto en la interfaz Ulysses-like de Clio |
| :--- | :--- | :--- |
| `#bookshelf-view` + `app/shelf.js` + `covers.js` | Obliga a salir por completo del editor para ver otros libros o proyectos. | Se convierte en un **Selector / Modal de Estantería opcional** para proyectos mayores, mientras las carpetas activas viven siempre a mano en el **Panel 1 (Biblioteca)**. |
| `#nav-hotzone` + `#nav-pane` (`app/nav.js`) | Cajón flotante que solo lista capítulos planos de un único libro. | Se divide en dos columnas reales estilo Ulysses: **Panel 1 (`LibrarySidebar`)** para grupos, subgrupos, filtros inteligentes y *Darlings*; y **Panel 2 (`SheetListPane`)** para las hojas del grupo activo. |
| `#bottombar #tabs` (`Manuscript \| Notes \| Outline \| Darlings` en `app/tabs.js`) | Cambiar a Notas, Esquema o Darlings oculta el manuscrito (`#paper` → `#aux-paper`), rompiendo el contexto visual. | **Se elimina la barra inferior de pestañas excluyentes:** *Outline* pasa a ser el toggle de vista **Corkboard** en el Panel 2; *Notes* pasa al **Inspector Derecho** y al **Split View**; *Darlings* pasa a colección fija en el Panel 1 e Inspector. |
| `#paper / #chapters` (`contenteditable` en `app/editor.js`, `typing*.js`) | Atado a HTML interno; carece de sintaxis Markdown visible/atenuada y de referencias académicas. | Se transforma en **Panel 3 (`EditorStage`)** con **CodeMirror 6** híbrido (*Markdown XL*), soportando hoja individual, apilamiento continuo **Glue** y división **Split View**. |
| `#aux-paper #outline-list` (`app/cards.js`) | Tarjetas atadas a cortes `<p class="scene-break">` dentro del HTML. | Evoluciona al **Corkboard View** sobre el Panel 2/3, donde cada tarjeta representa una hoja `.md` real mostrando `title`, `synopsis` y `status` de su cabecera YAML. |
| `#side-hotzone` + `#side-pane` (`app/footnotes.js`) + popups de metas (`app/spellcheck.js`) | Solo muestra notas adhesivas al pasar el ratón; las metas y estadísticas están dispersas en modales. | Se consolida en el **Panel 4 (`InspectorDrawer`)** desplegable (`Ctrl/Cmd+4`) con 4 secciones estilo Ulysses: *Metas/Estadísticas*, *Etiquetas/YAML*, *Notas de Hoja* y *Snapshots/Diff*. |
| `#bottombar #counters` | Barra fija permanente en la parte inferior. | Se estiliza como **píldora minimalista de estado** estilo Ulysses en la esquina superior/inferior del lienzo (palabras/meta circular), que se atenúa al escribir. |
| Diálogos dispersos en `app/export.js`, `app/print.js` y `manuscript.js` | Múltiples ventanas y constructores HTML/DOCX acoplados al hilo de UI. | Se unifican en el **Quick Export Popover (`Ctrl/Cmd+6`)** estilo Ulysses con selector de formato, *Style Sheet* y previsualización en vivo servida por Rust. |

### Cómo fluye visualmente la ventana de Clio según el momento creativo
1. **Modo Organización Total (Ulysses clásico — 3 paneles + Inspector):** `[Biblioteca 220px] | [Lista de Hojas / Corkboard 270px] | [Lienzo Editor flexible] | [Inspector 280px]`.
2. **Modo Estructuración y Consulta (Toque Scrivener):** `[Lista de Hojas o Corkboard] | [Editor Principal (Escena actual) ‖ Split View (Notas o Capítulo previo)]`.
3. **Modo Escritura Pura (Herencia directa de NEO — `Ctrl/Cmd+3`):** Se pliegan con una transición suave de 150 ms los paneles 1, 2 y 4; desaparecen bordes y barras al pulsar la primera tecla, dejando **exactamente la página serena centrada sobre fondo oscuro/papel de NEO**.

---

## 6. Plan Escalonado de Transformación (Etapas 0 a 6)

Cada etapa es un corte vertical completo que especifica **librerías que entran**, **decisiones de código**, **evolución del Frontend** y **workflows generales (Call Actions)** entre interfaz y backend.

---

### Etapa 0: Desacople del Puente Electron, Cascarón Interactivo React 19 + Tailwind v4 y Shell Tauri v2 (`clio/`)
**Objetivo:** Crear la nueva carpeta de aplicación `clio/`, romper la dependencia con Electron y entregar el **cascarón visual interactivo estilo Ulysses/Apple** (barra unificada de 44 px, 3 paneles colapsables + modo concentración + Inspector vacío + paleta `Ctrl+K`) conectado por `tauri-specta` a Rust con los activos heredados de NEO.

- **Librerías incorporadas:**
  - *Backend (`clio/src-tauri/`):* `tauri` (v2), `tauri-specta`, `specta`, `tokio`, `serde`, `serde_json`, `tauri-plugin-window-state`, `tempfile`, `thiserror`.
  - *Frontend (`clio/src/`):* `vite`, `typescript`, `react` (v19), `zustand`, `@tailwindcss/vite` (Tailwind v4), primitivas accesibles (`shadcn/ui` customizado / Radix / Base UI), `sonner`, `cmdk`, `lucide-react`, `@fontsource-variable/inter`, `@tauri-apps/api`.
- **Decisiones de código:**
  - Crear la interfaz tipada `ClioBridge` (`clio/src/bridge/`) sobre los bindings autogenerados de `tauri-specta`, prohibiendo cualquier llamada a APIs nativas fuera de este módulo.
  - Sustituir todas las lecturas síncronas de inicio de NEO (`i18n:get`, `paper:get`, `app:packaged`) por `app_bootstrap` antes de renderizar el árbol de `React 19`.
  - Transferir de `neo/` a `clio/`: fuentes tipográficas OFL (`neo/fonts/`), los 19 catálogos de idioma (`neo/locales/`) y la paleta semántica adaptada a los temas `Light`, `Paper` y `Night`.
  - Configurar ventana sin marco del SO (`decorations: false`, `minWidth: 1024`) con barra superior unificada de 44 px: controles minimizar/maximizar/cerrar a la **derecha** en Windows y Linux, y semáforo a la **izquierda** exclusivo en compilación macOS.
- **Evolución del Frontend (NEO → Ulysses):**
  - Desaparece la cascada de 25 `<script>` de NEO. Se monta el cascarón interactivo `<AppShell />` inspirado en `stitch_ui_clone_app` bajo las reglas anti-slop de `UI-Skills.md`: barra superior de 44 px, **Panel 1 (Biblioteca)**, **Panel 2 (Lista de Hojas)**, **Panel 3 (Lienzo de Papel)** e **Inspector Derecho**, todos colapsables mediante `Ctrl/Cmd + 1/2/3/4`, más paleta rápida `Ctrl/Cmd + K` (`cmdk`) y avisos discretos (`sonner`).
- **Workflows / Call Actions generales:**
  - **Arranque en frío:** Lanzamiento → `ClioBridge.bootstrap()` → `invoke('app_bootstrap')` en Rust (lee preferencias o aplica defaults silenciosos si no existen o están corruptas) → Hidrata `AppStore` (`theme`, `locale`, `layout`, `platform`) → Monta `<AppShell />`.
  - **Cambio de idioma, tema o paneles:** Acción en UI o `Ctrl+K` → Actualización instantánea en `AppStore` + `invoke('settings_update', { patch })` con escritura atómica en Rust (si falla en disco, dispara toast discreto en `sonner` sin interrumpir al usuario).
- **Hito de cierre:** Ejecutable nativo de Tauri en `clio/` abriendo en menos de 500 ms en Windows con estética Apple/Ulysses unslopped, temas/idiomas activos y Lote 0 de `neo/` depurado.

---

### Etapa 1: Motor de Archivos Markdown + YAML, Vigilancia e Índice en Rust
**Objetivo:** Construir el corazón del backend en Rust para leer, escribir de forma atómica, ordenar y vigilar proyectos reales compuestos por carpetas y archivos `.md`.

- **Librerías incorporadas:**
  - *Backend:* `notify`, `notify-debouncer-full`, `serde_yml`, `pulldown-cmark`, `tempfile`, `trash`, `sha2`, `ulid`, `dashmap`, `rusqlite`, `unicode-segmentation`, `tauri-plugin-dialog`.
- **Decisiones de código:**
  - Definir el esquema estándar de frontmatter YAML discreto de Clio (`id`, `goal`, `keywords`, `synopsis`, `status`, `bibliography`, `csl_style`, `created_at`) y el manifiesto `.order.json` por carpeta para respetar el orden manual sin renombrar archivos con prefijos numéricos frágiles.
  - Implementar `write_sheet_atomic`: serializa `YAML + Cuerpo`, escribe en `NamedTempFile` dentro de la misma carpeta, ejecuta `sync_all()`, calcula el `sha256`, lo registra en la tabla de *Write Fingerprints* y renombra sobre el destino final.
  - Construir `WorkspaceIndex` en Rust (`DashMap` en memoria respaldado por una caché `.clio-cache.sqlite` descartable fuera de sincronización) que indexa al vuelo únicamente metadatos YAML, primer encabezado `#`, extracto de 160 caracteres y conteo de palabras segmentado por `unicode-segmentation`.
  - Implementar detección de archivos virtuales no descargados en la nube (heredando la protección anti-bloqueo de iCloud/OneDrive documentada en NEO) para no congelar nunca hilos de lectura.
- **Evolución del Frontend (NEO → Ulysses):**
  - Se crea el `WorkspaceStore` (`zustand` + `React 19`) capaz de mantener en memoria reactiva el árbol jerárquico completo de carpetas y los resúmenes ligeros (`SheetSummary`) de cientos de hojas sin cargar aún el texto completo de todas ellas (a diferencia de NEO, que cargaba todos los `chapterHTML` del libro al abrirlo).
- **Workflows / Call Actions generales:**
  - **Abrir Biblioteca / Carpeta raíz:** Botón/Menú Abrir → `tauri-plugin-dialog` selecciona ruta → `invoke('workspace_open', { rootPath })` → Rust escanea árbol en paralelo, levanta `WorkspaceIndex`, inicia watcher `notify` y devuelve `WorkspaceSnapshot` → `WorkspaceStore` puebla grupos y hojas.
  - **Sincronización reactiva desde disco externo:** Usuario edita o crea un `.md` en otro programa → `notify-debouncer-full` detecta cambio → Rust verifica que no coincide con un *Write Fingerprint* propio → Reindexa solo ese archivo → Emite evento `listen('fs://workspace-delta', delta)` → `WorkspaceStore` actualiza el nodo exacto en pantalla sin parpadeos.
  - **Borrado seguro:** Acción eliminar hoja/carpeta → `invoke('fs_trash_item', { id })` → Rust mueve el archivo a la papelera del sistema operativo vía crate `trash` y actualiza `.order.json`.
- **Hito de cierre:** Apertura en milisegundos de un directorio real con subcarpetas y decenas de archivos `.md`, lectura intacta de cabeceras YAML y reflejo instantáneo en UI de cambios hechos fuera de la app.

---

### Etapa 2: Del `contenteditable` de NEO al Lienzo Híbrido `CodeMirror 6`
**Objetivo:** Construir el nuevo motor de escritura en texto plano con decoraciones estilo *Markdown XL* conservando todas las virtudes de comodidad tipográfica y autoguardado seguro de NEO.

- **Librerías incorporadas:**
  - *Frontend:* `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language`, `@codemirror/lang-markdown`, `@lezer/markdown`, `@codemirror/search`, `@replit/codemirror-vim`.
- **Decisiones de código:**
  - Diseñar el editor como un paquete modular de extensiones independientes (`src/editor/extensions/`) para que cada característica pueda activarse o desactivarse en caliente mediante `Compartment` de CodeMirror 6 (heredando la arquitectura limpia de `FEATURES` de `neo/app/core.js`):
    1. `markdownXlDecorations` (`ViewPlugin` basado en el árbol sintáctico incremental `@lezer/markdown`): escala encabezados `#..######`, atenúa delimitadores `*`, `_`, `~~`, `>` en todas las líneas excepto donde reside el cursor activo, y transforma comentarios `%%...%%`, notas `{++...++}`, notas al pie `[^n]` y citas `[@clave2025]` en widgets interactivos limpios (`WidgetType`).
    2. `neoSmartTypography` (`EditorView.inputHandler`): porta desde `neo/app/typing-rules.js` las comillas tipográficas según idioma (`QUOTE_STYLES`), raya/guion largo (`--` → `—`), puntos suspensivos y el disparador `[[` al inicio de línea para bloques monoespaciados estilo *LitRPG* con fuente IBM Plex Mono heredada de NEO.
    3. `typewriterAndFocus` (`ViewPlugin` + `EditorView.scrollMargins`): porta el centrado vertical suave de línea activa (*Typewriter Scrolling*) y la atenuación visual del resto de párrafos/oraciones (*Focus Mode*) usando clases en `Decoration.line`.
  - Sustituir el temporizador de guardado de `neo/app/saving.js` por una cola asíncrona por `sheet_id` con *debounce* de 800 ms + vaciado forzoso (`flush`) al cambiar de hoja, perder foco o cerrar ventana.
- **Evolución del Frontend (NEO → Ulysses):**
  - Se retiran `app/editor.js`, `app/typing.js`, `app/paragraphs.js`, `app/typing-rules.js`, `app/litrpg.js` y `app/vim.js`.
  - El antiguo `#paper` con páginas HTML se convierte en `<EditorCanvas />`: conserva los márgenes generosos, la anchura óptima de lectura (`--page-w` regulable en *Regular / Wide / Wider*), las tipografías literarias de NEO y el desvanecimiento automático de la interfaz en cuanto el autor comienza a teclear, pero ahora operando sobre Markdown puro con estética **Markdown XL**.
- **Workflows / Call Actions generales:**
  - **Abrir una hoja para editar:** Clic en hoja → `invoke('sheet_read', { sheetId })` → Rust devuelve `{ meta, bodyMarkdown, diskHash }` → `EditorController` carga `bodyMarkdown` en un `EditorState` limpio y guarda `diskHash` como referencia base.
  - **Ciclo de escritura y autoguardado seguro:** Tecleo en CodeMirror → Transacción actualiza conteo local en vivo → Tras 800 ms de pausa, dispara `invoke('sheet_save', { sheetId, bodyMarkdown, expectedHash })` → Rust compara `expectedHash` con el archivo en disco:
    - *Si coincide:* escribe atómicamente conservando el YAML, actualiza `WorkspaceIndex`, suma palabras netas al registro diario (`dailyCounts`) y retorna `{ newHash, wordCount }`.
    - *Si hubo edición externa simultánea:* aplica rescate estilo NEO creando hoja hermana de conflicto sin sobrescribir jamás ninguna de las dos versiones, y notifica vía evento `fs://conflict-resolved`.
- **Hito de cierre:** Redacción completamente fluida en un archivo Markdown de 100,000 palabras con decoraciones híbridas en tiempo real, modo máquina de escribir, modo Vim opcional y autoguardado atómico libre de pérdida de datos.

---

### Etapa 3: Transformación Visual a Ulysses — Tres Paneles, Filtros Inteligentes y Modo *Glue*
**Objetivo:** Completar la metamorfosis espacial desde la ventana mono-libro de NEO hacia el estudio clásico de tres paneles colapsables de Ulysses con edición continua multi-hoja.

- **Librerías incorporadas:**
  - *Frontend:* `@tanstack/react-virtual`, `@dnd-kit/core`, `@dnd-kit/sortable`, `lucide-react`.
- **Decisiones de código:**
  - Implementar `LayoutStore` con estado persistente de anchuras y visibilidad de paneles gobernado por atajos globales compatibles con teclados internacionales (conservando la lógica `keyLetter(e)` de NEO para distribuciones AZERTY/Dvorak/QWERTZ):
    - `Ctrl/Cmd + 1`: Mostrar/ocultar **Panel 1 (Biblioteca)**.
    - `Ctrl/Cmd + 2`: Mostrar/ocultar **Panel 2 (Lista de Hojas)**.
    - `Ctrl/Cmd + 3`: Activar/desactivar **Modo Enfoque** (colapsa todo excepto el lienzo, recreando al 100% la calma visual de NEO).
  - Construir en Rust el evaluador `FilterEngine` sobre `WorkspaceIndex` capaz de resolver en menos de 5 ms filtros combinados (etiquetas `AND/OR/NOT`, texto contenido, hojas con meta sin cumplir, modificadas en últimos N días).
  - Implementar `<GlueEditorStack />`: al seleccionar múltiples hojas (`Shift/Cmd+Click`) o hacer clic en un Grupo completo, monta la pila coordinada de instancias de CodeMirror separadas por divisores sutiles con el título de cada hoja, permitiendo navegación continua con teclado, búsqueda global sobre el conjunto y división rápida de una hoja en dos (`Split at Cursor`, equivalente moderno al triple-Enter de capítulo de NEO).
- **Evolución del Frontend (NEO → Ulysses):**
  - **Adiós a `#nav-pane` flotante y a `#bottombar #tabs`:** La ventana adopta la jerarquía clásica de Ulysses:
    1. **Columna 1 — `LibrarySidebar`:** Árbol anidado ilimitado de carpetas/subcarpetas con iconos y contadores, sección de *Filtros Inteligentes*, bandeja de *Darlings* y *Papelera*, más botón discreto para invocar el *Bookshelf Overlay* si se desea cambiar de macro-biblioteca.
    2. **Columna 2 — `SheetListPane`:** Tarjetas limpias virtualizadas mostrando título, previsualización de primeras líneas sin sintaxis, etiquetas de color y mini-progreso circular; soporta arrastrar para reordenar hojas dentro de un grupo o moverlas a otra carpeta del Panel 1.
    3. **Columna 3 — `EditorStage`:** Conmuta transparentemente entre vista de hoja única y flujo continuo **Glue** cuando hay selección múltiple.
- **Workflows / Call Actions generales:**
  - **Reordenamiento manual (*Drag & Drop*):** Usuario arrastra la Hoja C encima de la Hoja A en el Panel 2 → Actualización optimista inmediata en `WorkspaceStore` → `invoke('folder_set_order', { folderId, orderedIds })` → Rust persiste `.order.json` atómicamente.
  - **Edición en Modo *Glue*:** Usuario selecciona carpeta "Acto I" (12 hojas) → `invoke('sheets_read_batch', { sheetIds })` → `<GlueEditorStack />` renderiza el flujo continuo → Usuario edita párrafos en la hoja 3 y en la hoja 7 → La cola *debounced* invoca `sheet_save` únicamente para las hojas 3 y 7, manteniendo intactos los otros 10 archivos `.md` en disco.
  - **Dividir hoja en el cursor (`Split Sheet`):** Atajo `Ctrl/Cmd + Shift + S` → `invoke('sheet_split_at_offset', { sheetId, markdownBefore, markdownAfter })` → Rust guarda la primera parte, crea un nuevo `.md` inmediatamente debajo en `.order.json` con la segunda parte y actualiza el flujo *Glue* sin perder el foco.
- **Hito de cierre:** Flujo idéntico a Ulysses navegando grupos anidados, filtrando por etiquetas al instante, reordenando hojas con ratón y editando capítulos enteros como un rollo continuo sobre archivos `.md` independientes.

---

### Etapa 4: Inspector Derecho, *Corkboard*, *Split View*, *Snapshots* y *Darlings*
**Objetivo:** Incorporar el panel lateral de metadatos/metas de Ulysses y fusionar el 3% estratégico de Scrivener con las herramientas de seguridad creativa de NEO.

- **Librerías incorporadas:**
  - *Backend:* `similar` (cálculo de diferencias línea/palabra en Rust).
  - *Frontend:* `@codemirror/merge` (visor limpio de diferencias para restaurar escenas).
- **Decisiones de código:**
  - Almacenar las instantáneas en `.clio/snapshots/<sheet_id>/<timestamp>-<kind>.md` (soportando instantáneas manuales `Ctrl/Cmd+S` e instantánea automática previa al primer cambio del día, heredando exactamente la lógica probada `maybeDailySnapshot` y purga inteligente a 30 días de NEO).
  - Almacenar los fragmentos descartados en `.clio/darlings.json` (conservando texto Markdown, `sourceSheetId`, contexto circundante y fecha para restaurarlos a su lugar o arrastrarlos de vuelta al editor).
  - Construir un agregador reactivo en `WorkspaceIndex` que suma en cascada las palabras y metas de todas las subcarpetas e hijos de un grupo para mostrar el avance real de una novela o tesis completa.
- **Evolución del Frontend (NEO → Ulysses + Scrivener):**
  - **Reemplazo definitivo de `#side-pane` y `#aux-paper`:**
    1. **Columna 4 — `InspectorDrawer` (`Ctrl/Cmd + 4`):** Cajón lateral limpio dividido en cuatro pestañas ágiles:
       - *Metas:* Gráfico circular SVG estilo Ulysses (meta de hoja o grupo, exceso/faltante, conteo de palabras, caracteres, oraciones y tiempo estimado de lectura, más historial diario de rachas de NEO).
       - *Propiedades YAML:* Chips interactivos de `keywords`, selector de `status` (*Idea, Borrador, Revisión, Final*), campo `synopsis` y vínculo opcional a bibliografía `.bib`.
       - *Notas y Pendientes:* Bloc de notas acoplado al documento + índice clicable de todas las píldoras `%%comentario%%` y marcadores de pendiente dentro de la hoja activa (evolución directa de `stickies` y `notes-<id>.html` de NEO).
       - *Snapshots:* Línea de tiempo de versiones congeladas con vista comparativa integrada y botón *Restaurar* (que toma una instantánea de seguridad previa antes de restaurar).
    2. **Modo Tablero de Corcho (`CorkboardView`):** Conmutador en la cabecera de la lista de hojas que transforma el panel central en una cuadrícula responsiva de fichas estilo Scrivener (título, cuerpo editable de `synopsis` sincronizado en directo con el YAML, cinta de color por `status` y conteo), permitiendo planificar y reordenar visualmente toda la estructura antes o durante la redacción.
    3. **Editor Dividido (`SplitEditorView` — `Ctrl/Cmd + \`):** Divide el área de escritura en dos lienzos independientes (vertical u horizontal), permitiendo fijar en el panel secundario una hoja de investigación, bibliografía o escena previa (en modo lectura o edición viva) mientras se escribe en el panel principal.
- **Workflows / Call Actions generales:**
  - **Edición de sinopsis o meta desde Corkboard / Inspector:** Cambio en UI → `invoke('sheet_update_meta', { sheetId, metaPatch })` → Rust actualiza únicamente el bloque YAML del `.md` en disco sin alterar el cuerpo ni perder el cursor en CodeMirror → Reindexa agregados de carpeta → Actualiza anillos de progreso.
  - **Guardar en *Darlings* (*Kill your darlings*):** Usuario selecciona un pasaje y pulsa atajo o lo arrastra a *Darlings* → El editor retira la selección con soporte de `undo` → `invoke('darling_stash', { sourceSheetId, markdownSelection, anchorContext })` → Queda disponible en la bandeja lateral para consulta o reinserción.
  - **Congelar y comparar *Snapshot*:** `Ctrl/Cmd + S` → `invoke('snapshot_take', { sheetId, kind: 'manual' })` → Al seleccionar una versión previa en el Inspector, `invoke('snapshot_diff', { sheetId, snapshotId })` ejecuta `similar` en Rust y devuelve los tramos añadidos/borrados renderizados en el visor comparativo.
- **Hito de cierre:** Control absoluto de metas, etiquetas y sinopsis sincronizadas con YAML, planificación visual en tablero de corcho, escritura a doble panel y rescate infalible de versiones y descartes.

---

### Etapa 5: Motor Editorial Desacoplado (`Typst` + `Pandoc`) y Popover de Exportación Rápida
**Objetivo:** Retirar las exportaciones en navegador de NEO (`app/export.js`, `app/print.js`, `manuscript.js`, `Paged.js`) e implantar la tubería profesional estilo Ulysses para artículos académicos (APA) y edición literaria (PDF, EPUB, DOCX).

- **Librerías y motores incorporados:**
  - *Backend:* `typst`, `typst-pdf`, `hayagriva`, `epub-builder`, `zip` (para `.epub` y `.textpack`), `tauri-plugin-shell` (gestión del binario sidecar **Pandoc** para `.docx` / `.rtf`).
  - *Frontend:* `pdfjs-dist` (renderizado rápido de páginas de previsualización en canvas).
- **Decisiones de código:**
  - Diseñar en Rust una tubería de tres fases (`ExportPipeline`):
    1. **Fase de Ensamblaje (*Glue Compiler*):** Recoge la hoja activa, la selección múltiple o el árbol completo de una carpeta respetando `.order.json` y los roles estructurales heredados de NEO (*prólogo, parte, capítulo numerado, capítulo sin número, epílogo* declarados en YAML).
    2. **Fase de Limpieza Sintáctica (`pulldown-cmark` AST Filter):** Elimina según configuración del usuario comentarios `%%...%%` y notas `{++...++}`, normaliza separadores de escena `* * *`, preserva bloques monoespaciados y resuelve rutas locales de imágenes y portada.
    3. **Fase de Compilación por Destino de Archivo Local y Hoja de Estilo:**
       - *Destino Texto sin Formato (Plain Text `.txt`):* Serializa el árbol sintáctico eliminando marcas de formato o conservando sintaxis cruda según preferencia; soporta exportación directa a archivo, copia al portapapeles o apertura en editores externos.
       - *Destino Texto Enriquecido (Rich Text `.rtf`):* Convierte la jerarquía de Markdown XL a atributos tipográficos RTF estándar multiplataforma (negritas, cursivas, encabezados, listas, citas y notas al pie convertidas a notas RTF estándar) listos para procesadores de texto heredados o portapapeles enriquecido.
       - *Destino Markdown Estándar (`.md`) y Contenedores (`.textbundle` / `.textpack`):* Traduce la sintaxis extendida Markdown XL a Markdown estándar compatible con analizadores externos; en modos **TextBundle** (directorio) y **TextPack** (archivo comprimido), empaqueta el documento Markdown junto con una carpeta `assets/` que contiene todas las imágenes incrustadas y un `info.json` de metadatos para evitar enlaces rotos.
       - *Destino HTML (`.html` — Fragmento o Documento Completo):* Compila el AST a etiquetas semánticas HTML5 (`h1-h6`, `p`, `blockquote`, `ul/ol`, `pre/code`, `figure`). Ofrece dos submodos: **Fragmento** (solo el cuerpo marcado, listo para inyectar en un CMS o plantilla web) y **Documento completo** (estructura `html`, `head` y `body` con metadatos y CSS compilado desde la Hoja de Estilo seleccionada).
       - *Destino ePub (`.epub`):* Empaqueta una o varias hojas (convirtiendo cada hoja o encabezado principal en capítulos) dentro de un contenedor ePub 3 validado mediante `epub-builder` (o Pandoc). Permite configurar imagen de portada (archivo local o primera imagen del documento), metadatos editoriales completos (Título, Autor, Editorial, Idioma, Copyright, Identificador / ISBN), generación automática de Tabla de Contenidos navegable (TOC), incrustación de fuentes necesarias y aplicación de una Hoja de Estilo CSS adaptada a lectores electrónicos (*Clásica, Suiza, Moderna*).
       - *Destino PDF (`.pdf` — Académico, Editorial e Impresión):* Compila nativamente en milisegundos mediante **Typst + Hayagriva (CSL)** aplicando plantillas `.typ`:
         - *Parámetros físicos y tipográficos:* Tamaño de papel (A4, Carta/Letter, Legal, Ejecutivo, cortes KDP `5×8`, `5.25×8`, `5.5×8.5`, `6×9` con cálculo automático de margen interior o dimensiones personalizadas en mm/pulgadas), orientación (Vertical u Horizontal), márgenes (superior, inferior, izquierdo, derecho), encabezados y pies de página dinámicos (numeración, título, autor), letras capitulares y renderizado de bloques de código con resaltado de sintaxis.
         - *Académico (APA 7, MLA, Chicago, IEEE):* Resuelve claves `[@autor2025]` contra el `.bib` del proyecto aplicando el archivo oficial `.csl` embebido para generar portada normativa, citas parentéticas/narrativas y sección final de **Referencias** con sangría francesa.
         - *Manuscrito Editorial:* Formato estándar William Shunn a doble espacio para agencias y editoriales.
       - *Destino DOCX (`.docx` — Microsoft Word):* Compila el AST a formato OpenXML nativo sin depender de Microsoft Word instalado (vía sidecar **Pandoc** con `--reference-doc` y `--citeproc`), mapeando encabezados, párrafos, citas, listas, enlaces, notas al pie/finales e imágenes incrustadas a estilos de Word gobernados por la Hoja de Estilo activa.
- **Evolución del Frontend (NEO → Ulysses):**
  - Se crea el **Quick Export Popover (`Ctrl/Cmd + 6`)** flotante sobre el editor:
    - Barra superior de formato: `PDF` | `EPUB` | `DOCX` | `HTML` | `RTF` | `Markdown / TextBundle` | `Plain Text`.
    - Selector de *Style Sheet* contextual al formato (ej. *"Academic APA 7th"*, *"Novela Imprenta 6×9"*, *"Manuscrito Editorial Shunn"*, *"Ensayo Minimalista"*).
    - Opciones rápidas de limpieza (incluir/excluir comentarios, incluir/excluir sinopsis o títulos de hoja) y resumen estadístico final (palabras netas y páginas reales).
    - Visor central de **Vista Previa en Vivo** que se refresca en milisegundos al cambiar de plantilla, acompañado de botones directos: *Guardar archivo…*, *Copiar* y *Abrir en lector predeterminado*.
- **Workflows / Call Actions generales:**
  - **Previsualización instantánea:** Usuario pulsa `Ctrl/Cmd + 6` o cambia la Hoja de Estilo en el desplegable → `invoke('export_render_preview', { scopeIds, format, styleId, cleanOptions })` → Rust ejecuta `ExportPipeline` en memoria y devuelve el buffer PDF/HTML en ~50–150 ms → El Popover muestra la maquetación exacta página por página.
  - **Exportación definitiva a disco:** Clic en *Guardar…* → `tauri-plugin-dialog` confirma ruta destino → `invoke('export_write_file', { job, outputPath })` → Rust escribe el archivo final y ofrece abrirlo en el visor del sistema.
- **Hito de cierre:** Un mismo conjunto de hojas `.md` se exporta con dos clics y vista previa inmediata tanto a un *paper* académico en APA 7 con bibliografía real como a un libro listo para Kindle (EPUB 3) o imprenta (PDF/DOCX).

---

### Etapa 6: Ortografía Nativa, Respaldos, Migrador de Bibliotecas NEO y Pulido Final
**Objetivo:** Completar los servicios auxiliares en Rust sin penalizar memoria, ofrecer importación transparente desde NEO y otros formatos, y cerrar los instaladores multiplataforma.

- **Librerías incorporadas:**
  - *Backend:* `spellbook` (Hunspell nativo en Rust), `keyring` (almacenamiento cifrado del sistema operativo), `zip` (respaldos automáticos), `quick-xml` (lectura rápida para importación de `.docx` y `.fdx`).
- **Decisiones de código:**
  - Reemplazar `spell-worker.js` (Hunspell WASM en proceso auxiliar de Electron) por un servicio `SpellService` en Rust usando `spellbook` cargado de forma perezosa (*lazy*) solo cuando el escritor solicita explícitamente una revisión ortográfica (manteniendo intacta la regla de NEO de cero líneas rojas mientras se redacta y reutilizando los diccionarios con licencia MIT/BSD de `neo/dictionaries/`).
  - Reemplazar `backup-worker.js` por una tarea asíncrona de baja prioridad en Rust (`BackupService`) que genera un archivo `.zip` diario rotativo (conservando los últimos 14 días sin incluir cachés ni carpetas pesadas innecesarias) con *timeouts* por archivo para no bloquearse jamás ante archivos en la nube.
  - Construir `NeoLibraryMigrator` en Rust: lee una carpeta `NEO Library` existente (`library.json`, carpetas `book-*`, `book.json`, `chapters/*.html`, `notes*.html`, `darlings.json`, `stickies.json`), convierte limpiamente el HTML de capítulos a Markdown preservando cursivas, saltos de escena, notas al pie y bloques *LitRPG*, vuelca los metadatos a cabeceras YAML más `.order.json` y genera un proyecto Clio completo **en una carpeta nueva sin tocar ni alterar jamás la biblioteca original de NEO**.
- **Evolución del Frontend (NEO → Ulysses):**
  - Se reincorpora de forma opcional y pulida el **Bookshelf Overlay** (adaptando `covers.js` como generador ligero en canvas para portadas abstractas con tipografía real sobre proyectos raíz), permitiendo a los escritores que aman la estantería visual de NEO abrir sus libros desde allí antes de entrar al espacio de tres paneles.
  - Revisión integral de accesibilidad por teclado, atajos configurables, escalado de interfaz (`zoom` independiente para paneles y para texto del editor) y traducción completa de las nuevas etiquetas de interfaz en `locales/`.
- **Workflows / Call Actions generales:**
  - **Revisión ortográfica bajo demanda (`F7` / Menú):** `invoke('spell_check_sheet', { sheetId, lang })` → `SpellService` en Rust tokeniza el cuerpo Markdown ignorando bloques de código, claves de cita `[@...]` y URLs, devolviendo rangos de palabras desconocidas → CodeMirror pinta marcas temporales con `Decoration.mark` → Clic derecho invoca `invoke('spell_suggest', { word })` o `invoke('spell_learn', { word })`.
  - **Migración desde NEO o importación externa (`.docx`, `.txt`, `.md`, `.fountain`):** Usuario elige *Importar biblioteca NEO / Manuscrito…* → `invoke('import_execute', { sourcePath, targetFolder })` → Rust convierte, indexa y emite progreso por eventos → El nuevo proyecto aparece listo en el Panel 1 de Biblioteca.
- **Hito de cierre:** Instaladores nativos firmados y ligeros para Windows (`.exe` / `.msi`), macOS (`.dmg` universal) y Linux (`.AppImage` / `.deb`), importación verificada sin pérdida de una sola palabra desde bibliotecas reales de NEO y consumo de RAM en reposo drásticamente inferior a Electron.

---

## 7. Criterios Ejecutivos de Éxito

1. **Rendimiento nativo real:** Arranque en frío inferior a medio segundo, búsqueda y filtrado en menos de 10 ms y escritura a 60 fps constantes en manuscritos de más de 100,000 palabras, ocupando una fracción mínima de memoria y disco frente a la base actual en Electron.
2. **Soberanía y portabilidad al 100%:** Todo proyecto de Clio en disco consiste en carpetas reales con archivos `.md` legibles en cualquier editor de texto, acompañados únicamente de metadatos discretos sin formatos propietarios cerrados.
3. **Transición armónica NEO → Ulysses:** Potencia completa de tres paneles, modo *Glue*, *Corkboard*, *Split View* e Inspector cuando el autor organiza o edita, y retorno instantáneo en un atajo (`Ctrl/Cmd+3`) al lienzo silencioso y libre de distracciones de NEO cuando redacta.
4. **Inmunidad ante pérdidas de texto:** Escrituras atómicas, huellas contra colisiones de sincronización, *Snapshots* diferenciales y bandeja de *Darlings* garantizan que ninguna palabra escrita se pierda jamás.
5. **Calidad editorial y académica de primer nivel:** Compilación instantánea desde el mismo manuscrito en texto plano hacia entregas académicas normativas (APA 7 / MLA / Chicago con citas reales vía Typst + Hayagriva) y libros listos para publicación comercial (PDF editorial, EPUB 3 y DOCX).
