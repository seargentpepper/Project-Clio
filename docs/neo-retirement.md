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
| `neo/pocket/` | `REFERENCIA→FUTURO` | Evaluado en Etapa 6 (Fase 1 Q5): descartado del árbol activo para dejar repo limpio (`DEBT-002` cerrada; historial preservado en Git). | `ELIMINADO (Iteración 6)` |
| `neo/art.js` | `REFERENCIA→FUTURO` | Evaluado en Etapa 6 (Fase 1 Q5): descartado del árbol activo (`DEBT-002` cerrada; historial preservado en Git). | `ELIMINADO (Iteración 6)` |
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
| `neo/app/cards.js` | `REFERENCIA→BORRAR` | Reemplazado por `CorkboardView` sobre metadatos `synopsis`/`status` en YAML. | `ELIMINADO (Iteración 4)` |
| `neo/app/footnotes.js` | `REFERENCIA→BORRAR` | Reemplazado por notas al pie Markdown XL y pestaña *Notas y Pendientes* del `InspectorDrawer`. | `ELIMINADO (Iteración 4)` |
| `neo/app/saving.js`, `neo/app/undo.js` | `REFERENCIA→BORRAR` | Guardado, contabilidad diaria, `maybeDailySnapshot` y *undo* ya viven en Rust + CM6. | `ELIMINADO (Iteración 4)` |
| `neo/scripts/snapshots.test.js`, `snapshot-order.test.js`, `snapshot-thinning.test.js`, `snapshot-comparison.e2e.js`, `snapshot-order.e2e.js`, `outline-paste.test.js`, `notes-conflict.test.js`, `notes.e2e.js`, `footnotes.e2e.js`, `daily-words.test.js`, `words.e2e.js` | `REFERENCIA→BORRAR` | Casos borde cubiertos en tests nativos de Etapa 4. | `ELIMINADO (Iteración 4)` |

---

### Lote 5 — Cierre de Etapa 5 (Motor Editorial `Typst` + `Hayagriva` + `Pandoc` + Quick Export Popover)
**Gate previo obligatorio:** `ExportPipeline` completo (`.txt`, `.rtf`, `.md`, `.textbundle`/`.textpack`, `.html`, `.epub`, `.pdf` académico/editorial/KDP, `.docx`) y Quick Export Popover cerrados en Fase 7 Etapa 5.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/print/` (`paged.polyfill.js`, `hyphen/`, `LICENSE-pagedjs.txt`) | `REFERENCIA→BORRAR` | Reemplazado por el motor editorial nativo en Rust (`services/export/`). | `ELIMINADO (Iteración 5)` |
| `neo/manuscript.js` | `REFERENCIA→BORRAR` | Formato William Shunn portado a estilos nativos en Rust (`styles.rs`). | `ELIMINADO (Iteración 5)` |
| `neo/app/export.js`, `neo/app/print.js` | `REFERENCIA→BORRAR` | Reemplazados por `services/export/` en Rust y el `QuickExportPopover`. | `ELIMINADO (Iteración 5)` |
| `neo/scripts/print.test.js`, `manuscript.test.js`, `manuscript.e2e.js` | `REFERENCIA→BORRAR` | Validados por tests nativos del motor editorial y `QuickExportPopover.test.tsx` en Etapa 5. | `ELIMINADO (Iteración 5)` |

---

### Lote 6 — Cierre de Etapa 6 (Ortografía `spellbook`, Respaldos, `NeoLibraryMigrator` y Eliminación Definitiva de `neo/`)
**Gate previo obligatorio:** `SpellService`, `BackupService`, `NeoLibraryMigrator` probado sobre fixtures reales de NEO, `Bookshelf Overlay` (si se aprueba en spec) y consolidación de licencias de terceros cerrados en Fase 7 Etapa 6.

| Ruta en `neo/` | Categoría | Motivo / Destino en Clio | Estado |
| :--- | :--- | :--- | :--- |
| `neo/dictionaries/` | `EXTRAER→BORRAR` | Copiados `da`, `hu` y `uk` con sus licencias a `clio/src-tauri/resources/dictionaries/` para `spellbook` y borrada copia original. | `ELIMINADO (Iteración 6)` |
| `neo/spell-worker.js`, `neo/spell-ro.js`, `neo/app/spellcheck.js` | `REFERENCIA→BORRAR` | Reemplazados por `SpellService` (`spellbook 0.4`) en Rust y `SpellcheckBar.tsx` bajo demanda (`F7`). | `ELIMINADO (Iteración 6)` |
| `neo/backup-worker.js` | `REFERENCIA→BORRAR` | Reemplazado por `BackupService` en Rust (`zip` atómico rotativo a 14 días con `_left-out-of-this-backup.txt`). | `ELIMINADO (Iteración 6)` |
| `neo/app/find.js`, `neo/app/screenplay.js` | `REFERENCIA→BORRAR` | Búsqueda en CM6 (Etapa 2) e importador `.docx`/`.txt`/`.md` en Rust; guiones descartados por estabilidad (`DEBT-002` cerrada). | `ELIMINADO (Iteración 6)` |
| `neo/covers.js`, `neo/app/shelf.js` | `REFERENCIA→BORRAR` | Reemplazados por `coverGenerator.ts` y `BookshelfOverlay.tsx`. | `ELIMINADO (Iteración 6)` |
| `neo/main.js`, `neo/AGENTS.md`, `neo/README.md` | `LEGAL/MIGRACIÓN` | Esquema `NEO Library/` verificado y migrado en `ImportService::import_neo_library`. | `ELIMINADO (Iteración 6)` |
| `neo/scripts/` (restantes) | `REFERENCIA→BORRAR` | Últimos tests/fixtures de referencia retirados tras cubrir casos borde en `cargo test` y Vitest. | `ELIMINADO (Iteración 6)` |
| `neo/LICENSE`, `neo/licenses/` | `LEGAL/MIGRACIÓN` | Atribuciones consolidadas en `THIRD-PARTY-LICENSES.md` y licencias de diccionarios preservadas en `clio/src-tauri/resources/dictionaries/`. | `ELIMINADO (Iteración 6)` |
| **Directorio raíz `neo/`** | **CIERRE FINAL** | **Eliminado por completo del repositorio tras superar Fase 7 Etapa 6.** | `ELIMINADO (Iteración 6)` |

---

## 4. Protocolo Operativo en Cada Cierre de Iteración (Fase 8)

Al aprobar el Gate de Fase 7 de la Etapa `N`:
1. Revisar el **Lote `N`** en este documento y confirmar que cada fila cumple las 4 condiciones de la Sección 1.
2. Si algún archivo del lote sigue siendo necesario por deuda abierta, mantenerlo en `PENDIENTE`, registrar la causa en [docs/debt-register.md](debt-register.md) y asignar nueva etapa de retiro.
3. Ejecutar la eliminación de los archivos autorizados.
4. Re-ejecutar la suite completa (`cargo test --workspace` + tests frontend) para demostrar que Clio no tiene **ninguna dependencia accidental** hacia `neo/`.
5. Actualizar la columna `Estado` a `ELIMINADO (Iteración N)` y documentar el lote retirado en [CHANGELOG.md](../CHANGELOG.md).
