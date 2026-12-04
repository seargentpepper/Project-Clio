# CHANGELOG — Proyecto Clio

Todos los cambios notables del proyecto, requisitos cubiertos por iteración y retiros verificados de código legado de `neo/` se documentan en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

---

## [1.1.0-rc.1] — 2026-12-03 (Iteración 10 — Etapa 10 Completada: Tablero de Tarjetas Accionable, Menú Contextual y Lote)

### Añadido y Corregido (`src-tauri/` y `src/`)
- **Comandos IPC Posicionales (`REQ-1002`, `REQ-1003`):**
  - Implementados `fs_duplicate_sheet` y `fs_create_sheet_after` en [workspace_service.rs](src-tauri/src/services/workspace_service.rs) y [commands/workspace.rs](src-tauri/src/commands/workspace.rs) dentro de `spawn_blocking`, con escritura atómica, actualización inmediata de `.order.json`, soporte multi-raíz, capabilities (`47` comandos `v1` activos en [docs/contracts/ipc.md](docs/contracts/ipc.md)) y paridad en [clioBridge.ts](src/bridge/clioBridge.ts).
- **Supresión Quirúrgica del Menú Nativo y Menú Contextual Propio (`REQ-1001`, `REQ-1002`, `REQ-1004`):**
  - Añadido bloqueo de `contextmenu` fuera de campos editables de texto en [AppShell.tsx](src/components/shell/AppShell.tsx).
  - Creado [CardContextMenu.tsx](src/components/corkboard/CardContextMenu.tsx) accesible con clic derecho, botón `⋯` y `Shift+F10`, ofreciendo las 11 acciones (*Abrir en editor, Abrir en vista dividida, Nueva tarjeta después, Duplicar hoja, Secuenciar ▸, Mover a carpeta ▸ con guardado previo, Estado ▸, Renombrar, Guardar versión, Exportar esta hoja… y Mover a papelera*).
- **Barra Integrada, Secuenciación sin Arrastre, `F2` y Selección en Lote (`REQ-1003`, `REQ-1005`, `REQ-1006`, `REQ-1007`):**
  - Actualizado [CorkboardView.tsx](src/components/corkboard/CorkboardView.tsx) con barra superior integrada (`+ Nueva tarjeta`, criterio de orden, *Fijar orden actual como manual*, *Incluir subcarpetas*), atajos `Alt+Flechas` con flujo directo *Fijar orden actual como manual y aplicar*, renombrado en línea `F2` y selección múltiple (`Ctrl+clic` / `Shift+clic`) con barra de acciones en lote en [workspaceStore.ts](src/store/workspaceStore.ts), [workbenchViewStore.ts](src/store/workbenchViewStore.ts) y [exportStore.ts](src/store/exportStore.ts).

### Deuda Liquidada y Documentación (`docs/`)
- Publicado [docs/reports/iteration-10.md](docs/reports/iteration-10.md) (**56/56** Rust, **93/93** Vitest en **56/56** archivos, `0` fallos en auditorías) y marcada como `PAGADA (Iteración 10)` la deuda `DEBT-009` en [docs/debt-register.md](docs/debt-register.md).

---

## [1.1.0-beta.1] — 2026-12-03 (Iteración 9 — Etapa 9 Completada: Barra de Menús, Preferencias `Ctrl+,`, Cero Spanglish y Paleta Guiada)

### Añadido y Corregido (`src/`)
- **Barra de Menús Homologada en Segunda Franja (`REQ-901`, `REQ-902`):**
  - Creado [MenuBar.tsx](src/components/shell/MenuBar.tsx) con las 6 categorías (**Archivo, Edición, Marcado, Visualización, Proyecto, Ayuda**), navegación completa por teclado (`←`/`→`/`↑`/`↓`/`Enter`/`Escape`), atajos alineados a la derecha desde [shortcutsCatalog.ts](src/lib/shortcutsCatalog.ts) y estado deshabilitado cuando falta hoja o carpeta editable, integrado en [AppShell.tsx](src/components/shell/AppShell.tsx).
  - Extendidos [editorActions.ts](src/editor/editorActions.ts) y [EditorCanvas.tsx](src/editor/EditorCanvas.tsx) con acciones reales de edición y formato Markdown (`undo`, `redo`, `openFindInSheet`, `pastePlainText`, `focusEditor`, encabezados `H1`–`H6`, formato en línea, listas, bloques e inserciones).
  - Homologados los tooltips de [TitleBar.tsx](src/components/shell/TitleBar.tsx) y los atajos globales `Ctrl+,`, `F1`, `Ctrl+O` y `Ctrl+N` en [shortcuts.ts](src/lib/shortcuts.ts) sin interceptar atajos de edición del sistema operativo.
- **Ventana Modal de Preferencias `Ctrl+,` (`REQ-903`):**
  - Creado [PreferencesModal.tsx](src/components/preferences/PreferencesModal.tsx) con 4 pestañas accesibles por teclado (*General e idioma*, *Apariencia y tipografía*, *Editor*, *Respaldos y carpetas*), selector inmediato de los 19+ idiomas, guardado atómico vía `settings_update` y aviso no bloqueante en fallo de disco.
- **Cero Spanglish, Términos Naturales y Reactividad Inmediata (`REQ-904`, `REQ-905`):**
  - Completadas al `100 %` las traducciones activas en [es.json](src/i18n/locales/es.json) y [en.json](src/i18n/locales/en.json); eliminadas cadenas legadas `About NEO` / `Quit NEO` en todos los idiomas y sustituida jerga opaca (*Corkboard / Glue / Darlings / Snapshots*) por términos naturales (*Tablero de tarjetas / Vista continua / Recortes guardados / Versiones guardadas*).
  - Conectados todos los componentes montados y las comillas tipográficas CM6 (`EditorCanvas.tsx` y `GlueSheetEditor.tsx`) de forma reactiva al cambio de `locale`.
- **Paleta Guiada `Ctrl+K` / `Ctrl+O` y Referencia Rápida `F1` (`REQ-906`, `REQ-907`):**
  - Rediseñado [CommandPalette.tsx](src/components/command/CommandPalette.tsx) con encabezados localizados, descripciones breves en lenguaje natural, filtro preciso por tokens, búsqueda de hojas/carpetas en raíces montadas y estado vacío con recuperación.
  - Creado [QuickReferenceModal.tsx](src/components/help/QuickReferenceModal.tsx) (`F1` y diálogo *Acerca de Clio*) con restauración automática del foco al editor activo al cerrarse.

### Deuda Liquidada y Documentación (`docs/`)
- Publicado informe de validación [docs/reports/iteration-9.md](docs/reports/iteration-9.md) (**54/54** pruebas Rust, **87/87** Vitest en **53/53** archivos, `0` errores `typecheck`, build Vite OK, `6/6` auditorías transversales) y marcadas como `PAGADA (Iteración 9)` las deudas `DEBT-007` y `DEBT-008` en [docs/debt-register.md](docs/debt-register.md).

---

## [1.1.0-alpha.2] — 2026-12-03 (Iteración 8 — Etapa 8 Completada: Estantería a la Izquierda y Sesión Multi-Directorio Temporal)

### Añadido y Corregido (`src-tauri/` y `src/`)
- **Estantería Orientada a la Izquierda y Redacción Clara (`REQ-801`, `REQ-802`, `REQ-807`):**
  - Trasladado `titlebar-bookshelf-btn` al bloque izquierdo de controles (`titlebar-left-controls`) en [TitleBar.tsx](src/components/shell/TitleBar.tsx) y añadidos accesos en [LibrarySidebar.tsx](src/components/shell/LibrarySidebar.tsx) y estado vacío de [EditorStage.tsx](src/components/shell/EditorStage.tsx).
  - Rediseñado [BookshelfOverlay.tsx](src/components/bookshelf/BookshelfOverlay.tsx) con subtítulo explicativo del propósito de la Estantería, separación visual **En esta sesión** vs **Recientes**, acciones localizadas explícitas (*Añadir a esta sesión*, *Abrir en solitario*, *Soltar de la sesión*, *Quitar del historial*), estado vacío guiado y borrado no destructivo del historial mediante `SettingsPatch.recent_workspaces` (`DEBT-012`).
- **Inicio de Sesión Limpio por Privacidad (`REQ-804`, `appStore.ts`):**
  - Eliminada la auto-restauración de `last_workspace_path` en `hydrateFromBootstrap` (`0` carpetas montadas ni vigiladas automáticamente al arrancar), conservando los accesos recientes a un clic desde Estantería.
- **Sesión Multi-Directorio Paralela y Vigilancia Independiente (`REQ-803`, `REQ-805`, `REQ-806`):**
  - Evolucionado [workspace_service.rs](src-tauri/src/services/workspace_service.rs) con múltiples `MountedRootState`, detección de duplicado/solapamiento y liberación individual, junto con [workspace_watcher.rs](src-tauri/src/services/workspace_watcher.rs) manteniendo un `Debouncer` filtrado por cada `root_id`.
  - Registrados 3 nuevos comandos IPC `v1` (`workspace_mount_folder`, `workspace_unmount_folder`, `workspace_list_mounted`) en `spawn_blocking` con sus capabilities y bindings `tauri-specta` (`45` comandos activos en [docs/contracts/ipc.md](docs/contracts/ipc.md)).
  - Implementado protocolo atómico de *flush* previo al soltar cada raíz (`unmountFolder` en [workspaceStore.ts](src/store/workspaceStore.ts), cubriendo editor principal, vista dividida y Modo Pegado) abortando el desmontaje si falla algún guardado y preservando `.md`, cabeceras YAML y `.clio/` en disco.
- **Vista «Todas las hojas» Unificada y Aislamiento de Homónimos (`REQ-808`):**
  - Direccionamiento interno calificado `root::<root_id>::<inner_rel>` en [path_guard.rs](src-tauri/src/services/path_guard.rs) con cero prefijos escritos en disco, insignias `<Raíz>` / `<Raíz / subcarpeta>` en [SheetListPane.tsx](src/components/shell/SheetListPane.tsx) y [CorkboardView.tsx](src/components/corkboard/CorkboardView.tsx), y guardia de arrastre entre raíces distintas en [AppShell.tsx](src/components/shell/AppShell.tsx).

### Deuda Liquidada y Documentación (`docs/`)
- Publicado informe de validación [docs/reports/iteration-8.md](docs/reports/iteration-8.md) (**54/54** pruebas Rust, **68/68** Vitest, `45/45` contratos IPC, `0` fallos en auditorías) y marcada como `PAGADA (Iteración 8)` la deuda `DEBT-012` en [docs/debt-register.md](docs/debt-register.md).

---

## [1.1.0-alpha.1] — 2026-12-03 (Iteración 7 — Etapa 7 Completada: Estabilización Crítica)

### Corregido y Añadido (`src-tauri/` y `src/`)
- **Barra Superior con Clic Único Real (`REQ-701`, `TitleBar.tsx`):**
  - Corregido `isInteractiveTarget` para reconocer `Element` (cubriendo `<svg>` / `<path>` internos de `lucide-react`), eliminando el doble clic forzoso y el arrastre/maximizado accidental al pulsar controles de barra superior (`DEBT-003`).
- **Exportación Real Multi-Formato y «Markdown limpio» (`REQ-702`, `REQ-703`, `models/export.rs`, `exportStore.ts`, `QuickExportPopover.tsx`):**
  - Alineados `#[serde(rename = "...")]` en `ExportStyleId` y `PaperSize` con `src/ipc/bindings.ts`, restaurando previsualización y exportación real para **PDF, DOCX, EPUB, HTML, RTF, Markdown limpio y Texto plano** (`DEBT-004`).
  - Añadido `formatExportIpcError` + `try/catch` defensivo evitando bloqueos en *«Generating preview…»*, y renombrada la pestaña Markdown como **«Markdown limpio»** (*Clean Markdown*) con explicación de limpieza de YAML y comentarios privados.
- **Protección de RAM en Carpetas Mixtas y Respaldo `.zip` Opt-In (`REQ-705`, `REQ-706`, `backup_service.rs`, `workspace_watcher.rs`, `models/settings.rs`):**
  - Refactorizado `create_backup` a escritura en streaming directo a disco sobre `NamedTempFile` (`BufReader` + `std::io::copy`) con allowlist estricta del proyecto (`.md`, `.markdown`, `.bib`, `.order.json`, `.clio/` salvo backups/snapshots, e imágenes `<= 15 MiB`), excluyendo multimedia y ejecutables (`video.mp4`, `.exe`, `.bin`, etc.) (`DEBT-005`).
  - Filtrado previo de binarios en `WorkspaceWatcher` antes de `fs::read()` y actualización incremental de índice en `WorkspaceService` eliminando re-escaneos totales al guardar o mutar archivos.
  - Política *opt-in* por workspace (`backup_enabled_workspaces` + `hide_empty_folders` en `UserSettings` / `SettingsPatch`): abrir una carpeta no autorizada muestra un aviso no bloqueante con botón explícito para activar su respaldo diario.
- **Navegación Padre → Hijo, Árbol Colapsado y Conmutador «Incluir subcarpetas» (`REQ-704`, `REQ-707`, `REQ-708`):**
  - Nuevo comando IPC `v1` `workspace_load_folder(folder_rel_path, recursive)` en `spawn_blocking` + `FolderNode.loaded`: `workspace_open` realiza conteo ligero de subcarpetas leyendo únicamente cuerpos `.md` raíz.
  - Árbol lateral (`LibrarySidebar.tsx`) colapsado por defecto con contador dual (`directas / totales`), carga bajo clic/expansión y botón persistido para ocultar carpetas vacías sin `.md`.
  - Lista (`SheetListPane.tsx`) y Tablero (`CorkboardView.tsx`) muestran hojas directas por defecto y habilitan el conmutador **«Incluir subcarpetas»** con insignias de subcarpeta de origen (`DEBT-006`).

### Deuda Liquidada y Documentación (`docs/`)
- Publicado informe de validación [docs/reports/iteration-7.md](docs/reports/iteration-7.md) (**49/49** pruebas Rust, **59/59** Vitest, `0` fallos en auditorías transversales) y marcadas como `PAGADA (Iteración 7)` las deudas `DEBT-003`–`DEBT-006` en [docs/debt-register.md](docs/debt-register.md).

---

## [1.0.0-stage6] — 2026-11-29 (Iteración 6 — Etapa 6 Completada y Retiro Definitivo de `neo/`)

### Añadido (`clio/`)
- **Corrector Ortográfico Nativo Perezoso (`clio/src-tauri/src/services/spell_service.rs`, `commands/spell.rs`):**
  - Motor Hunspell puro en Rust (`spellbook 0.4`) con carga perezosa (`0 KB` en RAM al arrancar), base integrada `es` y `en` + diccionarios abiertos extraídos `da`, `hu`, `uk` en `clio/src-tauri/resources/dictionaries/` + carga de diccionarios `.aff`/`.dic` del usuario en `<app_config_dir>/dictionaries/`.
  - Tokenizador consciente de Markdown (ignora bloques de código, código en línea, URLs, emails, citas `[@clave]` y `%%...%%`), offsets UTF-16 exactos para CodeMirror 6 y diccionario personal atómico (`personal-dictionary.txt`) (`REQ-601`–`REQ-603`).
  - Extensión `spellcheck.ts`, `spellStore.ts` y barra discreta `SpellcheckBar.tsx` activados exclusivamente bajo demanda (`F7` / Paleta de Comandos) con sugerencias clicables reversibles con `Ctrl+Z`, *Ignorar* y *Aprender palabra*.
- **Respaldos `.zip` Automáticos Diarios y Manuales (`clio/src-tauri/src/services/backup_service.rs`, `commands/backup.rs`):**
  - Copia diaria silenciosa al abrir un workspace (idempotente por día) y respaldo manual bajo demanda en `.clio/backups/` con escritura atómica, verificación de integridad `ZipArchive`, rotación conservando los últimos **14** archivos y omisión segura de placeholders en la nube anotados en `_left-out-of-this-backup.txt` (`REQ-604`, `REQ-605`).
- **Migrador No Destructivo de Bibliotecas NEO e Importador Externo (`clio/src-tauri/src/services/import_service.rs`, `commands/import.rs`):**
  - `import_neo_library` convierte bibliotecas NEO (`book-*`, `book.json`, `chapters/*.html`, notas y `darlings.json`) a carpetas Clio `.md` + YAML + `.order.json` + `.clio/darlings.json` en una carpeta separada sin tocar jamás la biblioteca original (`REQ-606`).
  - `import_manuscript_files` (`quick-xml`) importa `.docx` (incluyendo estilos localizados de encabezado), `.txt` (UTF-8, UTF-16 LE/BE y Windows-1252) y `.md`, dividiendo automáticamente manuscritos con múltiples capítulos en subcarpetas ordenadas con `.order.json` (`REQ-607`).
- **Estantería Visual (*Bookshelf Overlay*) y Zoom Independiente (`clio/src/`):**
  - `coverGenerator.ts` y `BookshelfOverlay.tsx` con portadas deterministas, cambio rápido de proyectos recientes y accesos directos de importación y respaldo (`REQ-608`).
  - Zoom independiente para texto del editor (`Ctrl/Cmd++`, `Ctrl/Cmd+-`, `Ctrl/Cmd+0`, `--clio-editor-scale`) e interfaz (`--clio-ui-scale`) persistidos en `settings.json` con acotado seguro (`REQ-609`).

### Retirado de `neo/` (Lote 6 — Eliminación Definitiva)
- Consolidado `THIRD-PARTY-LICENSES.md` (MIT de NEO, diccionarios Hunspell abiertos y fuentes OFL), cerrada `DEBT-002` en `docs/debt-register.md` y **eliminado por completo el directorio `neo/` del repositorio** tras superar Fase 7 Etapa 6 (`docs/reports/iteration-6.md`).

---

## [0.6.0-stage5] — 2026-11-29 (Iteración 5 — Etapa 5 Completada)

### Añadido (`clio/`)
- **Motor Editorial Local en Rust e IPC (`clio/src-tauri/`):**
  - 2 nuevos comandos `v1` (`export_render_preview`, `export_write_file`) y evento tipado `export://progress` (`ExportProgressEvent`) sobre `tokio::task::spawn_blocking`, registrados en `tauri-specta`, `build.rs`, `capabilities/default.json` (`dialog:allow-save`, `allow-export-render-preview`, `allow-export-write-file`) y `docs/contracts/ipc.md` (`REQ-508`).
  - Pipeline modular `services/export/` (`assembler.rs`, `cleaner.rs`, `citations.rs`, `styles.rs`, `compilers.rs`) con soporte completo local y escritura atómica para los 7 formatos: `.txt`, `.md` / `.textbundle` / `.textpack`, `.html` (documento completo y fragmento), `.rtf`, `.epub` (EPUB 3 válido con `mimetype` sin compresión, OPF, TOC y portada opcional), `.pdf` (PDF 1.4 nativo en Rust con tamaños A4/Letter/Legal/Executive/KDP `5×8`–`6×9`, orientación, márgenes, encabezados y numeración) y `.docx` (OpenXML nativo en Rust con uso automático de `pandoc` si está instalado) (`REQ-501`–`REQ-507`).
  - Limpieza *Markdown XL* (`%%comentarios%%`, `{++notas++}`, separadores `* * *`) preservando bloques de código cercados, más resolución de citas `[@clave]` desde archivos `.bib` del workspace en estilos APA 7, MLA y Chicago con sección **Referencias** y avisos no bloqueantes ante claves faltantes (`REQ-501`, `REQ-502`).
  - Categoría `ErrorCategory::Export` (`ExportTemplateNotFound`, `ExportCompileFailed`) activada en `error.rs` y `docs/error-taxonomy.md` (`REQ-512`).
- **Quick Export Popover y Disparadores (`clio/src/`):**
  - `exportStore.ts` con vaciado previo de editores sucios (hoja única, *Glue* y *Split*), guardia de respuestas obsoletas, exportación por hoja actual o grupo completo, guardado atómico mediante diálogo nativo (`Save File…`) y copia directa al portapapeles (`Copy`) sin abrir aplicaciones externas automáticamente (`REQ-509`–`REQ-511`).
  - `QuickExportPopover.tsx` con vista previa instantánea aislada en `iframe` (`sandbox=""`), contador de palabras/páginas estimadas, avisos no bloqueantes, 9 estilos editoriales y metadatos opcionales, accesible mediante `Ctrl/Cmd+6`, botón en `TitleBar.tsx` y *Quick Export* en `CommandPalette.tsx` (`REQ-509`, `REQ-510`).

### Retirado de `neo/` (Lote 5 — `docs/neo-retirement.md`)
- Eliminados tras superar Fase 7 Etapa 5: `neo/print/`, `neo/manuscript.js`, `neo/app/export.js`, `neo/app/print.js`, `neo/scripts/print.test.js`, `neo/scripts/manuscript.test.js` y `neo/scripts/manuscript.e2e.js`.

---

## [0.5.0-stage4] — 2026-11-29 (Iteración 4 — Etapa 4 Completada)

### Añadido (`clio/`)
- **Backend Rust e IPC de Metadatos, Estadísticas, Notas, *Snapshots* y *Darlings* (`clio/src-tauri/`):**
  - 11 nuevos comandos `v1` (`sheet_update_meta`, `daily_counts_get`, `sheet_notes_get`, `sheet_notes_save`, `snapshot_list`, `snapshot_take`, `snapshot_diff`, `snapshot_restore`, `darlings_list`, `darling_stash`, `darling_delete`) con crates `similar` y `ulid`, registrados en `tauri-specta`, `build.rs`, `capabilities/default.json` y `docs/contracts/ipc.md`.
  - Actualización selectiva de cabecera YAML (`patch_yaml_frontmatter`) preservando byte a byte el cuerpo Markdown y campos YAML desconocidos (`REQ-404`).
  - Nuevos servicios atómicos en `.clio/`: `stats_service.rs` (contabilidad diaria neta sin inflación al leer, `REQ-403`), `notes_service.rs` (notas acopladas por archivo, `REQ-405`), `snapshot_service.rs` (instantáneas manuales, diaria automática previa al primer cambio del día, purga a 30 días preservando manuales, diff vía `similar` y respaldo automático `pre-restore`, `REQ-409`–`REQ-410`) y `darlings_service.rs` (`stash`, `list`, `delete` y recuperación ante corrupción, `REQ-411`–`REQ-412`).
- **Inspector de 4 Pestañas, Tablero de Corcho, Editor Dividido y *Darlings* (`clio/src/`):**
  - `InspectorDrawer.tsx` con 4 pestañas (*Metas* con anillo, oraciones, lectura, cascada por carpeta e historial diario; *Propiedades* YAML con chips/estado/sinopsis/`.bib`; *Notas* con bloc acoplado e índice clicable de `%%...%%` y `{++...++}`; *Snapshots* con `SnapshotDiffModal.tsx` sobre `@codemirror/merge`) (`REQ-401`–`REQ-405`, `REQ-409`–`REQ-410`).
  - `CorkboardView.tsx` en el área central con tarjetas editables sincronizadas a YAML y reordenamiento D&D (`REQ-406`, `REQ-407`).
  - `SplitEditorPane.tsx` editable en ambos lados con orientación vertical/horizontal (`Ctrl/Cmd+\`) y autoguardado atómico independiente (`REQ-408`).
  - `DarlingsPane.tsx` lateral sin ocultar el editor con contador en `LibrarySidebar`, extracción reversible (`Ctrl+Z`), reinserción en cursor y comandos en `Ctrl+K` + `Ctrl/Cmd+Shift+K` (`REQ-411`, `REQ-412`).

### Retirado de `neo/` (Lote 4 — `docs/neo-retirement.md`)
- Eliminados tras superar Fase 7 Etapa 4: `neo/app/cards.js`, `footnotes.js`, `saving.js`, `undo.js` y los 11 tests/E2E legados del Lote 4.

---

## [0.4.0-stage3] — 2026-11-29 (Iteración 3 — Etapa 3 Completada)

### Añadido (`clio/`)
- **Backend Rust e IPC de Organización, Filtros y Modo *Glue* (`clio/src-tauri/`):**
  - 9 nuevos comandos `v1` (`folder_set_order`, `fs_move_item`, `sort_rules_get`, `sort_rule_set`, `index_query_filter`, `filters_list`, `filters_save_all`, `sheets_read_batch`, `sheet_split_at_offset`) registrados en `tauri-specta`, `build.rs`, `capabilities/default.json` y `docs/contracts/ipc.md`.
  - Extensión retrocompatible de `PanelLayoutState` (`library_width`, `sheet_list_width`) con acotado seguro (`REQ-301`).
  - Escritura atómica de `.order.json` con supresión de eco y movimiento de `.md` entre carpetas con renombrado incremental automático ante colisión (`(2)`, `(3)`) (`REQ-303`, `REQ-304`).
  - Nuevo `services/filter_engine.rs` evaluando filtros inteligentes (`AND`/`OR`/`NOT`, texto, estado, meta, días recientes) en `< 10 ms` sobre 500 archivos `.md`, con persistencia atómica y recuperación segura en `.clio/filters.json` y `.clio/sort-rules.json` (`REQ-305`–`REQ-307`).
  - Lectura en lote no bloqueante aislando *cloud placeholders* o errores por archivo (`sheets_read_batch`) y división atómica en el cursor (`sheet_split_at_offset`) con nombrado automático desde `# Título` o `<nombre> (parte 2).md` (`REQ-309`, `REQ-312`, `REQ-313`).
- **Tres Paneles Ulysses, Drag & Drop, Filtros Inteligentes y Modo *Glue* (`clio/src/`):**
  - `ColumnResizeHandle.tsx` y slots aislados en `AppShell.tsx` con persistencia de anchos por dispositivo y toggles `< 16 ms` (`REQ-301`).
  - `SheetListPane.tsx` virtualizado con `@tanstack/react-virtual` (600+ `.md`), búsqueda rápida con `Escape`, selector de seriación persistente por carpeta con *"Fijar como orden manual"* y botón *"Editar grupo en Glue"* (`REQ-302`, `REQ-305`, `REQ-308`, `REQ-309`).
  - Reordenamiento Drag & Drop (`@dnd-kit/core` + `@dnd-kit/sortable`) de `.md` y subcarpetas, movimiento entre carpetas arrastrando al árbol de Biblioteca con respaldo accesible y reversión optimista ante error (`REQ-303`, `REQ-304`).
  - `SmartFilterModal.tsx` y sección interactiva de filtros personalizados en `LibrarySidebar.tsx` (`REQ-306`, `REQ-307`).
  - `glueStore.ts`, `GlueEditorStack.tsx` y `GlueSheetEditor.tsx`: carga progresiva por lotes visibles, autoguardado selectivo por `.md`, navegación `↑/↓` entre fronteras CM6, tarjetas de aviso con *Reintentar*, resolución automática no destructiva de conflictos por archivo y atajo `Ctrl/Cmd+Shift+S` (*Split at Cursor*) + comandos en `Ctrl+K` (`REQ-309`–`REQ-314`).

### Retirado de `neo/` (Lote 3 — `docs/neo-retirement.md`)
- Eliminados tras superar Fase 7 Etapa 3: `neo/app/nav.js`, `tabs.js`, `menu.js`, `options.js`, `core.js` y los 5 tests/E2E legados (`tabs.e2e.js`, `options.e2e.js`, `pages.e2e.js`, `load.e2e.js`, `features.test.js`).

---

## [0.3.0-stage2] — 2026-11-29 (Iteración 2 — Etapa 2 Completada)

### Añadido (`clio/`)
- **Backend Rust e IPC de Escritura Segura (`clio/src-tauri/`):**
  - Nuevos comandos `sheet_read` y `sheet_save` (`v1`) y evento tipado `fs://conflict-resolved` (`ConflictResolvedEvent`) expuestos con `tauri-specta`, capabilities explícitas (`allow-sheet-read`, `allow-sheet-save`, `core:window:allow-destroy`) y preservación intacta de `sheet_read_preview` (`REQ-201`, `REQ-210`, `REQ-212`).
  - Preservación exacta al byte de cabeceras YAML (incluyendo campos desconocidos y comentarios) mediante `raw_frontmatter_prefix` + `reassemble_document`, protección de solo lectura ante YAML malformado (`REQ-202`), escritura atómica durable con `WriteFingerprintRegistry` (`hash_hex` SHA-256) y protocolo no destructivo de conflictos creando hoja gemela `<nombre> (conflicto YYYY-MM-DD HH-MM-SS).md` con `chrono` (`REQ-210`, `REQ-212`).
  - Extensión retrocompatible `EditorSettings` (`page_width`, `typewriter_mode`, `focus_mode`, `smart_typography`, `vim_mode`) con `#[serde(default)]` en `UserSettings`/`SettingsPatch` y variante `ConcurrentConflict` activada en `AppError` (`REQ-208`, `REQ-212`).
- **Lienzo Híbrido CodeMirror 6 y Artesanía NEO (`clio/src/`):**
  - Contenedor imperativo aislado `EditorCanvas.tsx` (cargado de forma perezosa con *code-splitting* para preservar arranque `< 500 ms`) con reconfiguración en caliente vía `Compartment` sin recrear el editor ni perder cursor.
  - 4 extensiones modulares en `clio/src/editor/extensions/`: `markdownXl.ts` (decoraciones amigables *Markdown XL* revelando sintaxis en cursor y cajas *LitRPG*), `smartTypography.ts` (comillas por idioma, `--` → `—` / `–` en alemán, `...` → `…`, `[[` → bloque cercado Markdown estándar, reversible con `Ctrl+Z` e inmune a pegado/IME), `typewriterFocus.ts` (*Typewriter* y *Focus Mode* `off`/`paragraph`/`sentence`) y `searchAndVim.ts` (`@codemirror/search` y `@replit/codemirror-vim`) (`REQ-203`–`REQ-207`).
  - `editorStore.ts` con autoguardado *debounced* a 800 ms, *flush* en `Ctrl+S`/cambio de hoja/`window.blur`, adopción silenciosa en hojas limpias, recuperación sin pérdida ante fallos de escritura, píldora minimalista de conteo tabular + estado de guardado, toggles en `CommandPalette` (`Ctrl+K`) y diálogo de confirmación `UnsavedCloseDialog.tsx` al cerrar con cambios pendientes (`REQ-208`–`REQ-213`).
  - Verificación de rendimiento en manuscrito de 100,000 palabras (`large-document-100k-words.test.ts`) y suite E2E Playwright (`clio/e2e/stage2-editor.spec.ts`) (`REQ-214`).

### Retirado de `neo/` (Lote 2 — `docs/neo-retirement.md`)
- Eliminados tras superar Fase 7 Etapa 2: `neo/app/editor.js`, `typing.js`, `paragraphs.js`, `typing-rules.js`, `litrpg.js`, `vim.js` y los 14 tests/E2E legados de escritura del Lote 2.

---

## [0.2.0-stage1] — 2026-11-29 (Iteración 1 — Etapa 1 Completada)

### Añadido (`clio/`)
- **Motor de Carpetas Reales Markdown + YAML (`clio/src-tauri/`):**
  - Escaneo no invasivo (`workspace_open`, `v1`) de carpetas anidadas del explorador sin crear archivos ocultos ni modificar bytes/`mtime` existentes (`REQ-101`, `REQ-111`), indexado en memoria con `DashMap` (~60 ms para 200 `.md` en 40 subcarpetas, `REQ-102`).
  - Parser no invasivo (`pulldown-cmark` + `serde_yml` + `unicode-segmentation`) con extracción de título, extracto, palabras y YAML, más tolerancia segura a cabeceras YAML malformadas (`REQ-103`, `REQ-104`).
  - Filtros de exclusión (`ignore_rules.rs`) para `.git`, `.clio`, `node_modules`, `.stfolder`, `.DS_Store`, `desktop.ini`, `Thumbs.db`, `.tmp` y `.syncthing.*.tmp` (`REQ-105`), y detección sin `unsafe` de placeholders en la nube (`cloud_guard.rs`, `REQ-106`).
  - Vigilancia en tiempo real (`WorkspaceWatcher` sobre `notify-debouncer-full`) con `WriteFingerprintRegistry` (`sha256` TTL 2 s) y evento tipado `WorkspaceDeltaEvent` (`fs://workspace-delta`, `< 500 ms`, `REQ-107`).
  - Operaciones CRUD seguras sobre disco (`fs_create_folder`, `fs_create_sheet` atómico con `NamedTempFile` + `sync_all` + `persist_noclobber`, `fs_rename_item` con protección ante colisiones/traversal, `fs_trash_item` vía Papelera del SO con preservación ante fallo) y lectura previa limpia (`sheet_read_preview`) (`REQ-108`–`REQ-110`, `REQ-112`).
- **Interfaz Viva y Puente Tipado (`clio/src/`):**
  - `@tauri-apps/plugin-dialog` encapsulado en `clioBridge.ts` junto a `workspaceStore.ts` suscrito a deltas en vivo y reapertura automática de `last_workspace_path` con recuperación silenciosa si la ruta desapareció (`REQ-112`).
  - Árbol recursivo de carpetas en `LibrarySidebar`, tarjetas vivas con extracto/palabras/etiquetas/insignias discretas en `SheetListPane`, lectura Markdown limpia y estado "Abrir carpeta…" en `EditorStage`, métricas y anillo de meta reales en `InspectorDrawer`, breadcrumb vivo en `TitleBar` y acción "Abrir carpeta…" en `CommandPalette`.
  - Validación E2E Playwright (`clio/e2e/stage1-workspace.spec.ts`) en `1024×640` y `1440×900`.

### Retirado de `neo/` (Lote 1 — `docs/neo-retirement.md`)
- Eliminados tras superar Fase 7 Etapa 1 y cubrir sus casos borde con tests nativos en Rust: `neo/scripts/icloud.test.js`, `neo/scripts/power-loss.test.js`, `neo/scripts/library-folder.test.js` y `neo/scripts/library-move.test.js`.

---

## [0.1.0-stage0] — 2026-11-29 (Iteración 0 — Etapa 0 Completada)

### Añadido (`clio/`)
- **Núcleo Tauri v2 + Rust (`clio/src-tauri/`):**
  - Ventana nativa sin bordes (`decorations: false`, `minWidth: 1024`, `minHeight: 640`) y persistencia de geometría con `tauri-plugin-window-state` (`REQ-002`, `REQ-011`).
  - `SettingsStore` con escritura atómica (`NamedTempFile` + `sync_all`), rotación `.bak` y recuperación silenciosa ante configuración ausente o corrupta (`REQ-011`, `REQ-012`).
  - Comandos IPC asíncronos `app_bootstrap` (`v1`) y `settings_update` (`v1`) sobre `spawn_blocking`, `AppError` serializable y autogeneración TypeScript con `tauri-specta` (`REQ-001`, `REQ-013`).
- **Cascarón Interactivo React 19 + Tailwind v4 (`clio/src/`):**
  - Barra superior unificada de `44 px` estilo Apple/Ulysses con arrastre seguro y controles derechos en Windows/Linux vs semáforo izquierdo exclusivo en macOS (`REQ-003`, `REQ-004`, `REQ-005`).
  - Layout horizontal memoizado de 3 paneles (`LibrarySidebar`, `SheetListPane`, `EditorStage`) + `InspectorDrawer` con atajos internacionales `Ctrl/Cmd+1/2/4` (`REQ-006`) y Modo Concentración `Ctrl/Cmd+3` con restauración exacta de paneles previos (`REQ-007`).
  - Paleta rápida `Ctrl/Cmd+K` sobre `cmdk` + Radix Dialog (`REQ-008`), avisos no bloqueantes con `sonner` (`REQ-013`), temas `Light` / `Paper` / `Night` con contadores `tabular-nums` sin animaciones de odómetro (`REQ-009`) y los 19 catálogos de idioma migrados con cadena de respaldo `regional → base → en` (`REQ-010`).

### Retirado de `neo/` (Lote 0 — `docs/neo-retirement.md`)
- Registrado commit semilla de origen de `hughhowey/neo`: `7366b41f5a21d90b049e0408f250a42da056c900` (licencia MIT preservada en `neo/LICENSE` y `clio/src/assets/fonts/LICENSE-*.txt`).
- Eliminados artefactos del **Lote 0** tras extraer fuentes, idiomas y tokens cromáticos a `clio/`: `neo/.git`, `neo/Claude outputs/`, `neo/.github/`, `neo/build/`, `neo/.oxlintrc.json`, `neo/.gitignore`, `neo/CONTRIBUTING.md`, `neo/TUTORIAL.md`, `neo/whats-new.json`, `neo/TRANSLATING.md`, scripts exclusivos de release/empaquetado Electron, `neo/fonts/`, `neo/locales/`, `neo/i18n.js`, `neo/styles.css`, `neo/preload.js`, `neo/index.html`, `neo/app/startup.js`, `neo/package.json` y `neo/package-lock.json`.
- Conservados intactos bajo `DEBT-002`: `neo/pocket/`, `neo/art.js`, `neo/app/screenplay.js` y Lotes 1–6.

---

## [Pre-0.1.0] — Preparación SDD

### Fase 0 — Preparación Spec-Driven Development (SDD)
- Definida la visión ejecutiva, stack oficial y hoja de ruta escalonada (Etapas 0 a 6) en `Clio.md`.
- Incorporada la metodología SDD de 8 fases en `Spec-Driven Development (SDD).md`.
- Creada la estructura documental y de gobernanza del proyecto:
  - Contexto raíz y directivas de stack: `AGENTS.md`, `docs/constitution.md`, `stacks/tauri.md`.
  - Contratos y registros anti-deuda: `docs/contracts/ipc.md`, `docs/contracts/state.md`, `docs/error-taxonomy.md`, `docs/unsafe-register.md`, `docs/debt-register.md`.
  - Plan de eliminación progresiva de código legado: `docs/neo-retirement.md`.
  - Directorios y plantillas operativas de iteración: `docs/specs/`, `docs/reports/`, `docs/templates/`.
- Sin código fuente generado todavía; `neo/` permanece intacto como referencia hasta el cierre de gates por etapa.
