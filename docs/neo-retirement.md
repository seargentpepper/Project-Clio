# Plan de Retiro y Eliminación Progresiva de `neo/` — Proyecto Clio

> **Regla adicional del proyecto (`docs/constitution.md §5`):** La carpeta `neo/` es la semilla conceptual, fuente de activos reutilizables y oráculo temporal de reglas de negocio, pero **no es el código final de Clio**. A medida que Clio reemplaza cada subsistema, el código inútil o ya superado de `neo/` se elimina progresivamente de forma controlada hasta la desaparición total de `neo/` al cerrar la Etapa 6.

---

## 1. Gate de Retiro Seguro (Cuándo se puede borrar un archivo de `neo/`)

**Prohibido borrar archivos de `neo/` de forma improvisada durante la Fase 6.** Toda eliminación ocurre exclusivamente en la **Fase 8 (Cierre de iteración)** y únicamente cuando se cumplen **las cuatro condiciones**:

1. **Gate de Fase 7 superado:** La iteración/etapa de Clio que sustituye esa pieza cerró `docs/reports/iteration-{N}.md` sin ningún ❌.
2. **Activos extraídos y atribuidos:** Si el elemento contenía fuentes, traducciones, diccionarios, tokens CSS o avisos legales, ya fueron migrados a la estructura de Clio y verificados en build.
3. **Sin dependencia de referencia pendiente:** Ninguna etapa futura (incluyendo `NeoLibraryMigrator` en Etapa 6) necesita leer ese archivo para verificar compatibilidad o formatos heredados.
4. **Trazabilidad cerrada:** Se actualiza la columna `Estado` de este documento a `ELIMINADO (Iteración N)` y se añade la línea correspondiente en `CHANGELOG.md`.

### Nota de higiene previa (Git anidado y Licencias)
- El directorio `neo/` contiene actualmente un sub-repositorio `neo/.git`. Antes de ejecutar cualquier borrado en la Etapa 0, debe confirmarse si `neo/` pasa a ser un directorio normal del repositorio principal de Clio (eliminando `neo/.git` una vez fijado el hash de referencia de origen en `CHANGELOG.md`) para que los borrados progresivos queden versionados de forma limpia.
- `neo/LICENSE` (MIT) y `neo/licenses/` **no se eliminan hasta la Etapa 6**, después de consolidar todas las atribuciones legales aplicables en un `THIRD-PARTY-LICENSES.md` o `NOTICE` de Clio.

---

## 2. Clasificación de Elementos de `neo/`

| Código | Significado | Momento de acción |
| :--- | :--- | :--- |
| **`DESCARTABLE-0`** | Ruido o infraestructura exclusiva de NEO/Hugh que Clio nunca usará. | Borrar al cerrar **Etapa 0** (sin necesidad de reemplazo). |
| **`EXTRAER→BORRAR`** | Activo estático reutilizable (fuentes, locales, diccionarios, tokens). | Copiar/adaptar a Clio y borrar copia original en el mismo cierre de etapa. |
| **`REFERENCIA→BORRAR`** | Código Electron/JS o tests que sirven como oráculo de casos borde. | Conservar solo como lectura hasta cerrar la etapa que lo reemplaza; luego borrar. |
| **`LEGAL/MIGRACIÓN`** | Esquema de biblioteca NEO y licencias necesarios hasta el migrador final. | Borrar únicamente al cerrar **Etapa 6** (eliminación definitiva de `neo/`). |

---

## 3. Calendario Escalonado de Eliminación (Etapa 0 → Etapa 6)

> **Leyenda de `Estado`:** `PENDIENTE` (intacto hoy) · `EXTRAÍDO` (activos copiados a Clio, pendiente borrado) · `ELIMINADO` (borrado y registrado en `CHANGELOG.md`).

---

### Lote 0 — Cierre de Etapa 0 (Desacople de Electron y Shell Tauri v2)
**Gate previo obligatorio:** Ventana nativa Tauri v2 operativa con `app_bootstrap`, temas cromáticos e `i18n` funcionando desde `src/` y `src-tauri/` (Fase 7 Etapa 0 en verde).

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/.git` | `HIGIENE-0` | Commit origen `7366b41f5a21d90b049e0408f250a42da056c900` registrado en `CHANGELOG.md`; desacoplado de repo anidado. | `ELIMINADO (Iteración 0)` |
| `neo/Claude outputs/` | `DESCARTABLE-0` | Artefactos residuales de sesiones externas del repo original. Sin valor para Clio. | `ELIMINADO (Iteración 0)` |
| `neo/.github/` | `DESCARTABLE-0` | Workflows CI/CD de `electron-builder` y `pocket.yml` exclusivos del repo de Hugh Howey. | `ELIMINADO (Iteración 0)` |
| `neo/build/` | `DESCARTABLE-0` | Entitlements y recursos de empaquetado de `electron-builder` (Tauri usa `src-tauri/`). | `ELIMINADO (Iteración 0)` |
| `neo/.oxlintrc.json`, `neo/.gitignore` | `DESCARTABLE-0` | Configuración de lint/git del antiguo proyecto Electron. | `ELIMINADO (Iteración 0)` |
| `neo/CONTRIBUTING.md`, `neo/TUTORIAL.md`, `neo/whats-new.json`, `neo/TRANSLATING.md` | `DESCARTABLE-0` | Documentación de usuario/releases específica de NEO. | `ELIMINADO (Iteración 0)` |
| `neo/pocket/` | `REFERENCIA→FUTURO` | Conservar temporalmente como referencia opcional a futuro (`DEBT-002`); excluido del core actual Desktop Horizontal. | `PENDIENTE` |
| `neo/art.js` | `REFERENCIA→FUTURO` | Conservar temporalmente como referencia opcional a futuro (`DEBT-002`); fuera del core actual. | `PENDIENTE` |
| `neo/scripts/bundle.js`, `release.js`, `try.js`, `updater-portable.test.js`, `whats-new.test.js`, `window-icon.test.js`, `preload-args.test.js` | `DESCARTABLE-0` | Herramientas de release manual de Hugh y pruebas exclusivas de empaquetado Electron. | `ELIMINADO (Iteración 0)` |
| `neo/fonts/` | `EXTRAER→BORRAR` | Transferir tipografías OFL y sus `LICENSE-*.txt` a `clio/src/assets/fonts/` y eliminar carpeta original en `neo/`. | `ELIMINADO (Iteración 0)` |
| `neo/locales/` e `neo/i18n.js` | `EXTRAER→BORRAR` | Transferir los 19 catálogos JSON y lógica pura de traducción a `clio/src/i18n/` y eliminar originales en `neo/`. | `ELIMINADO (Iteración 0)` |
| `neo/styles.css` | `EXTRAER→BORRAR` | Extraer tokens cromáticos/tipográficos hacia `clio/src/styles/tokens.css` y retirar tras validar temas en Etapa 0. | `ELIMINADO (Iteración 0)` |
| `neo/preload.js`, `neo/index.html`, `neo/app/startup.js` | `REFERENCIA→BORRAR` | Reemplazados por `ClioBridge` (`tauri-specta`), `AppShell` (`React 19`) y `app_bootstrap`. | `ELIMINADO (Iteración 0)` |
| `neo/package.json`, `neo/package-lock.json` | `REFERENCIA→BORRAR` | Descartados tras migrar pruebas de arranque, temas e `i18n` a `clio/`. | `ELIMINADO (Iteración 0)` |

---

### Lote 1 — Cierre de Etapa 1 (Persistencia Markdown + YAML, `notify` e Índice Rust)
**Gate previo obligatorio:** `WorkspaceIndex`, escritura atómica durable, *Write Fingerprints*, detección de archivos virtuales en la nube y `fs_trash_item` cerrados en Fase 7 Etapa 1.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/scripts/icloud.test.js`, `power-loss.test.js`, `library-folder.test.js`, `library-move.test.js` | `REFERENCIA→BORRAR` | Sus casos borde (placeholders en la nube, cortes eléctricos, validación de rutas) deben estar cubiertos por tests nativos en Rust (`cargo test`). | `ELIMINADO (Iteración 1)` |

---

### Lote 2 — Cierre de Etapa 2 (Lienzo Híbrido `CodeMirror 6` + Artesanía NEO)
**Gate previo obligatorio:** `CodeMirror 6` operativo con `markdownXlDecorations`, `neoSmartTypography`, `typewriterAndFocus`, `@replit/codemirror-vim`, búsqueda y autoguardado con resolución de conflictos cerrados en Fase 7 Etapa 2.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/app/editor.js` | `REFERENCIA→BORRAR` | Reemplazado por `<EditorCanvas />` y `EditorController` sobre `CodeMirror 6`. | `ELIMINADO (Iteración 2)` |
| `neo/app/typing.js`, `neo/app/paragraphs.js`, `neo/app/typing-rules.js` | `REFERENCIA→BORRAR` | Reemplazados por la extensión `neoSmartTypography` y reglas nativas Markdown en CM6. | `ELIMINADO (Iteración 2)` |
| `neo/app/litrpg.js` | `REFERENCIA→BORRAR` | Reemplazado por la extensión opcional de bloques monoespaciados en CM6. | `ELIMINADO (Iteración 2)` |
| `neo/app/vim.js` | `REFERENCIA→BORRAR` | Reemplazado por `@replit/codemirror-vim`. | `ELIMINADO (Iteración 2)` |
| `neo/scripts/dashes.test.js`, `quotes.test.js`, `typewriter.test.js`, `typing-style.test.js`, `non-breaking-marks.test.js`, `spans.test.js`, `key-letter.test.js`, `zoom-rules.test.js`, `caret.e2e.js`, `dropcap.e2e.js`, `emphasis.e2e.js`, `litrpg.e2e.js`, `incoming-quotes.e2e.js`, `twodevices.e2e.js` | `REFERENCIA→BORRAR` | Casos borde migrados a Vitest / `cargo test` de Etapa 2. | `ELIMINADO (Iteración 2)` |

---

### Lote 3 — Cierre de Etapa 3 (Tres Paneles Ulysses, Filtros Inteligentes y Modo *Glue*)
**Gate previo obligatorio:** `LibrarySidebar`, `SheetListPane`, `FilterEngine`, `.order.json` y `<GlueEditorStack />` cerrados en Fase 7 Etapa 3.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/app/nav.js`, `neo/app/tabs.js` | `REFERENCIA→BORRAR` | Reemplazados por la arquitectura de 3 paneles colapsables (eliminación de `#nav-pane` y `#bottombar #tabs`). | `ELIMINADO (Iteración 3)` |
| `neo/app/menu.js`, `neo/app/options.js` | `REFERENCIA→BORRAR` | Reemplazados por menús nativos Tauri v2, atajos `LayoutStore` y panel de preferencias de Clio. | `ELIMINADO (Iteración 3)` |
| `neo/app/core.js` | `REFERENCIA→BORRAR` | Sus roles estructurales (`CHAPTER_KINDS`) y lógica de títulos ya viven en el modelo de dominio de Rust y `WorkspaceStore`. | `ELIMINADO (Iteración 3)` |
| `neo/scripts/tabs.e2e.js`, `options.e2e.js`, `pages.e2e.js`, `load.e2e.js`, `features.test.js` | `REFERENCIA→BORRAR` | Flujos de interfaz legacy ya superados por tests E2E de los 3 paneles. | `ELIMINADO (Iteración 3)` |

---

### Lote 4 — Cierre de Etapa 4 (Inspector, *Corkboard*, *Split View*, *Snapshots* y *Darlings*)
**Gate previo obligatorio:** `InspectorDrawer`, `CorkboardView`, `SplitEditorView`, `SnapshotService` (`similar` + `@codemirror/merge`) y `DarlingsService` cerrados en Fase 7 Etapa 4.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/app/cards.js` | `REFERENCIA→BORRAR` | Reemplazado por `CorkboardView` sobre metadatos `synopsis`/`status` en YAML. | `PENDIENTE` |
| `neo/app/footnotes.js` | `REFERENCIA→BORRAR` | Reemplazado por notas al pie Markdown XL y pestaña *Notas y Pendientes* del `InspectorDrawer`. | `PENDIENTE` |
| `neo/app/saving.js`, `neo/app/undo.js` | `REFERENCIA→BORRAR` | Guardado, contabilidad diaria, `maybeDailySnapshot` y *undo* ya viven en Rust + CM6. | `PENDIENTE` |
| `neo/scripts/snapshots.test.js`, `snapshot-order.test.js`, `snapshot-thinning.test.js`, `snapshot-comparison.e2e.js`, `snapshot-order.e2e.js`, `outline-paste.test.js`, `notes-conflict.test.js`, `notes.e2e.js`, `footnotes.e2e.js`, `daily-words.test.js`, `words.e2e.js` | `REFERENCIA→BORRAR` | Casos borde cubiertos en tests nativos de Etapa 4. | `PENDIENTE` |

---

### Lote 5 — Cierre de Etapa 5 (Motor Editorial `Typst` + `Hayagriva` + `Pandoc` + Quick Export Popover)
**Gate previo obligatorio:** `ExportPipeline` completo (`.txt`, `.rtf`, `.md`, `.textbundle`/`.textpack`, `.html`, `.epub`, `.pdf` académico/editorial/KDP, `.docx`) y Quick Export Popover cerrados en Fase 7 Etapa 5.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/print/` (`paged.polyfill.js`, `hyphen/`, `LICENSE-pagedjs.txt`) | `REFERENCIA→BORRAR` | Reemplazado por `Typst` embebido en Rust (guionado y paginación nativos sin Chromium oculto). | `PENDIENTE` |
| `neo/manuscript.js` | `REFERENCIA→BORRAR` | Formato William Shunn portado a plantilla `.typ` y plantilla `--reference-doc` en Rust. | `PENDIENTE` |
| `neo/app/export.js`, `neo/app/print.js` | `REFERENCIA→BORRAR` | Reemplazados por `ExportPipeline` en Rust y el Quick Export Popover. | `PENDIENTE` |
| `neo/scripts/print.test.js`, `manuscript.test.js`, `manuscript.e2e.js` | `REFERENCIA→BORRAR` | Validados por tests de integración del motor editorial en Etapa 5. | `PENDIENTE` |

---

### Lote 6 — Cierre de Etapa 6 (Ortografía `spellbook`, Respaldos, `NeoLibraryMigrator` y Eliminación Definitiva de `neo/`)
**Gate previo obligatorio:** `SpellService`, `BackupService`, `NeoLibraryMigrator` probado sobre fixtures reales de NEO, `Bookshelf Overlay` (si se aprueba en spec) y consolidación de licencias de terceros cerrados en Fase 7 Etapa 6.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/dictionaries/` | `EXTRAER→BORRAR` | Copiar diccionarios compatibles con licencia abierta a `src-tauri/resources/dictionaries/` para `spellbook` y borrar copia original. | `PENDIENTE` |
| `neo/spell-worker.js`, `neo/spell-ro.js`, `neo/app/spellcheck.js` | `REFERENCIA→BORRAR` | Reemplazados por `SpellService` en Rust (`spellbook`). | `PENDIENTE` |
| `neo/backup-worker.js` | `REFERENCIA→BORRAR` | Reemplazado por `BackupService` asíncrono en Rust (`zip`). | `PENDIENTE` |
| `neo/app/find.js`, `neo/app/screenplay.js` | `REFERENCIA→BORRAR` | Lógica de importación `.docx`/`.fountain` (si entra en spec) portada a Rust (`import_execute`); búsqueda ya vive en CM6 desde Etapa 2. *(Nota: si en Fase 1 se excluyen guiones `.fountain`/`.fdx`, `screenplay.js` puede adelantarse al Lote 0).* | `PENDIENTE` |
| `neo/covers.js`, `neo/app/shelf.js` | `REFERENCIA→BORRAR` | Portadas generativas y estantería opcional migradas al `Bookshelf Overlay` (o descartadas si en Fase 1 se opta solo por `LibrarySidebar`). | `PENDIENTE` |
| `neo/main.js`, `neo/AGENTS.md`, `neo/README.md` | `LEGAL/MIGRACIÓN` | Conservados hasta Etapa 6 como documentación exacta del formato en disco `NEO Library/` para `NeoLibraryMigrator`; eliminados al validar la migración. | `PENDIENTE` |
| `neo/scripts/` (restantes: `import*.test.js`, `spellcheck.test.js`, `screenplay*.test.js`, `find.e2e.js`, `cover-text.e2e.js`, etc.) | `REFERENCIA→BORRAR` | Últimos tests de referencia retirados tras verificar sus equivalentes en Clio. | `PENDIENTE` |
| `neo/LICENSE`, `neo/licenses/` | `LEGAL/MIGRACIÓN` | Consolidar avisos MIT de NEO y licencias de fuentes/diccionarios en `THIRD-PARTY-LICENSES.md` de Clio antes de eliminar. | `PENDIENTE` |
| **Directorio raíz `neo/`** | **CIERRE FINAL** | Confirmar directorio vacío y **eliminar `neo/` por completo del repositorio**. | `PENDIENTE` |

---

## 4. Protocolo Operativo en Cada Cierre de Iteración (Fase 8)

Al aprobar el Gate de Fase 7 de la Etapa `N`:
1. Revisar el **Lote `N`** en este documento y confirmar que cada fila cumple las 4 condiciones de la Sección 1.
2. Si algún archivo del lote sigue siendo necesario por deuda abierta, mantenerlo en `PENDIENTE`, registrar la causa en [docs/debt-register.md](debt-register.md) y asignar nueva etapa de retiro.
3. Ejecutar la eliminación de los archivos autorizados.
4. Re-ejecutar la suite completa (`cargo test --workspace` + tests frontend) para demostrar que Clio no tiene **ninguna dependencia accidental** hacia `neo/`.
5. Actualizar la columna `Estado` a `ELIMINADO (Iteración N)` y documentar el lote retirado en [CHANGELOG.md](../CHANGELOG.md).
