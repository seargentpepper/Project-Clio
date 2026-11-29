# Plan Técnico — Etapa 2: Lienzo Híbrido `CodeMirror 6`, Artesanía Tipográfica, Autoguardado Seguro y Resolución de Conflictos

> **Cumplimiento SDD (Fase 4):** Toda ruta, tipo, comando o afirmación técnica porta su ancla obligatoria (`[repo: ...]`, `[spec: REQ-XXX]` o `[contrato: §X]`). Este documento no contiene código de implementación.

---

## 0. Restricciones Globales

- **Carpeta de aplicación y retiro progresivo:** Todo el código nuevo vive en `clio/src-tauri/` y `clio/src/`; `neo/` no se edita (`[repo: AGENTS.md:40-44]`). Al cerrar Fase 7 de Etapa 2 se retira el **Lote 2** de `docs/neo-retirement.md` (`[repo: docs/neo-retirement.md:70-80]`).
- **Frontera declarativa vs imperativa:** React 19 + Zustand gobiernan el shell, la paleta `Ctrl+K`, la píldora de estado y el diálogo de confirmación de cierre; `CodeMirror 6` gobierna imperativamente el buffer de escritura y jamás se recrea por re-renders de React (`[repo: docs/constitution.md:31]`, `[spec: REQ-208]`).
- **Aislamiento de YAML y cero contaminación en disco:** `CodeMirror 6` recibe únicamente el cuerpo Markdown limpio (`[repo: docs/constitution.md:23,31]`, `[spec: REQ-201]`). Ninguna decoración visual, resaltado de búsqueda ni marcador de enfoque se escribe en el archivo `.md` (`[spec: REQ-203]`, `[spec: REQ-207]`).
- **Protección ante YAML malformado:** Hojas con `frontmatter_malformed = true` se abren estrictamente en solo lectura hasta que el YAML sea reparado (`[spec: REQ-202]`, decisión humana Fase 1).
- **Escritura atómica durable y supresión de eco:** Todo guardado utiliza `NamedTempFile` + `sync_all()` + `persist()` en el mismo directorio registrando previamente la huella SHA-256 en `WriteFingerprintRegistry` (`[repo: clio/src-tauri/src/services/write_fingerprints.rs:16-64]`, `[repo: docs/constitution.md:20-21]`, `[spec: REQ-210]`).
- **No pérdida de datos ante conflictos:** Prohibido *last-write-wins*; ante discrepancia de `expected_hash` o cambio externo sobre hoja sucia, se conserva el borrador local y se guarda la versión externa como hoja gemela con marca temporal emitiendo `fs://conflict-resolved` (`[repo: docs/constitution.md:11]`, `[repo: docs/contracts/state.md:33-35]`, `[spec: REQ-212]`).
- **Contratos previos intactos:** `sheet_read_preview` permanece activo sin cambios de firma (`[repo: clio/src-tauri/src/commands/workspace.rs:101-109]`, decisión humana Fase 1 Q7).
- **Retrocompatibilidad de preferencias:** Extensión de `UserSettings` y `SettingsPatch` con `#[serde(default)]` preservando `schema_version = 1` (`[repo: clio/src-tauri/src/models/settings.rs:61-93]`, `[spec: REQ-208]`).
- **Seguridad Tauri v2 (`stacks/tauri.md`):** Cero `unwrap()`/`expect()`/`panic!()` en comandos IPC; todo I/O de disco en `tokio::task::spawn_blocking`; `0 unsafe`; regeneración de `clio/src/ipc/bindings.ts` vía `tauri-specta`; actualización simultánea de `build.rs` y `capabilities/default.json`; toda llamada IPC encapsulada en `clio/src/bridge/clioBridge.ts` (`[repo: stacks/tauri.md:11-49]`).
- **Regla estricta de pruebas Rust:** Ejecutar siempre `cargo test --manifest-path clio/src-tauri/Cargo.toml` sin filtros ni flags adicionales (`[repo: AGENTS.md:72-73]`).

---

## 1. Contexto y Anclaje (*Technical Discovery*)

La sonda sobre el repositorio actual confirma los componentes reutilizables y las piezas nuevas requeridas:

1. **Dominio de hojas en Rust (`WorkspaceService`):** `clio/src-tauri/src/services/workspace_service.rs` ya mantiene `active_root`, `sheets_index`, `cloud_detector` y `fingerprints` (`[repo: clio/src-tauri/src/services/workspace_service.rs:53-59]`), identificando hojas por `rel_path: String` (`[repo: clio/src-tauri/src/models/workspace.rs:25-37]`). Se extiende con `read_sheet` y `save_sheet` sin alterar `read_sheet_preview`.
2. **Separación de frontmatter (`markdown_parser.rs`):** `split_frontmatter` ya divide `--- ... ---` en `Closed`/`Unclosed`/`None` (`[repo: clio/src-tauri/src/services/markdown_parser.rs:25-47]`). Se extiende para exponer la porción cruda exacta del encabezado YAML (`raw_frontmatter_prefix: Option<String>`) de modo que `save_sheet` reensamble `raw_frontmatter_prefix + body_markdown` preservando al byte campos desconocidos, orden y comentarios YAML (`[spec: REQ-210]`).
3. **Huellas de escritura (`write_fingerprints.rs`):** `WriteFingerprintRegistry::hash_bytes` ya calcula SHA-256 (`[repo: clio/src-tauri/src/services/write_fingerprints.rs:21-28]`). Se añade un helper `hash_hex` (hexadecimal de 64 caracteres) para el contrato `disk_hash` / `expected_hash` (`[spec: REQ-201]`, `[spec: REQ-210]`, `[spec: REQ-212]`).
4. **Preferencias y paleta (`settings.rs`, `appStore.ts`, `CommandPalette.tsx`):** `UserSettings` (`[repo: clio/src-tauri/src/models/settings.rs:62-71]`) se extiende con `editor: EditorSettings` (`#[serde(default)]`); `appStore.ts` (`[repo: clio/src/store/appStore.ts:14-30]`) y `CommandPalette.tsx` (`[repo: clio/src/components/command/CommandPalette.tsx:60-195]`) exponen sus conmutadores inmediatos (`[spec: REQ-208]`).
5. **Control de cierre y atajos (`TitleBar.tsx`, `shortcuts.ts`, `AppShell.tsx`):** `TitleBar.tsx` invoca `clioBridge.closeWindow()` (`[repo: clio/src/components/shell/TitleBar.tsx:87,242]`) y `shortcuts.ts` gestiona `Ctrl+1/2/3/4/K` con `keyLetter` internacional (`[repo: clio/src/lib/shortcuts.ts:8-66]`). En Etapa 2 se añade `Ctrl+S` (flush inmediato) e intercepción de cierre de ventana con diálogo de confirmación cuando el editor tiene cambios sin guardar (`[spec: REQ-210]`).
6. **Oráculos de NEO (Lote 2):** `neo/app/typing-rules.js` (`[repo: neo/app/typing-rules.js:758-800]`) y `neo/app/litrpg.js` (`[repo: neo/app/litrpg.js:15-48]`) fijan el comportamiento esperado para `--` → `—` (y `–` en alemán), `...` → `…`, comillas tipográficas por idioma, reversibilidad con `Ctrl+Z` y disparo `[[` al inicio de línea (`[spec: REQ-204]`, `[spec: REQ-214]`).

---

## 2. Arquitectura y Componentes

### 2.1 Componentes Backend en Rust (`clio/src-tauri/`) — `[contrato: §2.1]`

| Módulo / Ruta | Estado | Responsabilidad | Ancla / Origen |
| :--- | :--- | :--- | :--- |
| `clio/src-tauri/Cargo.toml` | Extendido (`[repo: clio/src-tauri/Cargo.toml:1]`) | Añade `chrono` (formato de marca temporal para hojas gemelas de conflicto) si aún no está presente. | `[contrato: §3.2]`, `[spec: REQ-212]` |
| `clio/src-tauri/build.rs` y `capabilities/default.json` | Extendidos (`[repo: clio/src-tauri/build.rs:1]`, `[repo: clio/src-tauri/capabilities/default.json:1]`) | Registra `sheet_read` y `sheet_save` en `AppManifest` y permisos `allow-sheet-read`, `allow-sheet-save` en `default.json`. | `[contrato: §3.4]`, `[repo: stacks/tauri.md:32]` |
| `clio/src-tauri/src/error.rs` | Extendido (`[repo: clio/src-tauri/src/error.rs:1]`) | Activa variante `concurrent_conflict` (`SYNC_CONFLICT_DETECTED`, `ErrorCategory::Sync`, `recoverable: true`). | `[repo: docs/error-taxonomy.md:32]`, `[spec: REQ-212]` |
| `clio/src-tauri/src/models/settings.rs` | Extendido (`[repo: clio/src-tauri/src/models/settings.rs:61-93]`) | Define enums `PageWidth` (`regular`/`wide`/`wider`), `FocusMode` (`off`/`paragraph`/`sentence`), struct `EditorSettings` (`page_width`, `typewriter_mode`, `focus_mode`, `smart_typography`, `vim_mode`) y extiende `UserSettings` + `SettingsPatch` con `#[serde(default)]`. | `[contrato: §3.2]`, `[spec: REQ-205]`, `[spec: REQ-206]`, `[spec: REQ-208]` |
| `clio/src-tauri/src/models/workspace.rs` | Extendido (`[repo: clio/src-tauri/src/models/workspace.rs:1-78]`) | Añade `SheetDocument`, `SheetSaveOutcome` (`Saved` / `ConflictResolved`), `SheetSaveResult` y evento `ConflictResolvedEvent` (`fs://conflict-resolved`). | `[contrato: §3.1]`, `[contrato: §3.2]` |
| `clio/src-tauri/src/services/markdown_parser.rs` | Extendido (`[repo: clio/src-tauri/src/services/markdown_parser.rs:25-83]`) | Expone `split_raw_frontmatter_prefix(raw)` y `reassemble_document(prefix, body, line_ending)` para preservar YAML crudo y saltos de línea sin mutación espuria. | `[spec: REQ-201]`, `[spec: REQ-210]` |
| `clio/src-tauri/src/services/write_fingerprints.rs` | Extendido (`[repo: clio/src-tauri/src/services/write_fingerprints.rs:21-28]`) | Expone `hash_hex(bytes: &[u8]) -> String` para generar `disk_hash` SHA-256 determinista. | `[spec: REQ-201]`, `[spec: REQ-210]` |
| `clio/src-tauri/src/services/workspace_service.rs` | Extendido (`[repo: clio/src-tauri/src/services/workspace_service.rs:53-250]`) | Implementa `read_sheet(rel_path)` (devuelve `SheetDocument` con `disk_hash` y `read_only` si `frontmatter_malformed`), `save_sheet(rel_path, body_markdown, expected_hash)` (rechaza si `frontmatter_malformed`; verifica hash; si coincide escribe atómicamente + fingerprint + reindexa; si diverge crea hoja gemela `<stem> (conflicto YYYY-MM-DD HH-MM-SS).md` con contenido externo, guarda versión local atómicamente y retorna `ConflictResolved`). | `[spec: REQ-201]`, `[spec: REQ-202]`, `[spec: REQ-210]`, `[spec: REQ-212]`, `[spec: REQ-213]` |
| `clio/src-tauri/src/commands/workspace.rs` y `lib.rs` | Extendidos (`[repo: clio/src-tauri/src/commands/workspace.rs:1-109]`, `[repo: clio/src-tauri/src/lib.rs:15-28]`) | Expone `sheet_read` y `sheet_save` en `spawn_blocking`, emite `ConflictResolvedEvent` cuando hay conflicto y registra ambos comandos + evento en `specta_builder()`. | `[contrato: §3.1]`, `[repo: stacks/tauri.md:22]` |

### 2.2 Componentes Frontend en TypeScript + React 19 + CodeMirror 6 (`clio/src/`) — `[contrato: §2.2]`

| Módulo / Ruta | Estado | Responsabilidad | Ancla / Origen |
| :--- | :--- | :--- | :--- |
| `clio/package.json` | Extendido (`[repo: clio/package.json:16-29]`) | Añade `@codemirror/state`, `@codemirror/view`, `@codemirror/commands`, `@codemirror/language`, `@codemirror/lang-markdown`, `@lezer/markdown`, `@codemirror/search`, `@replit/codemirror-vim`. | `[contrato: §2.2]`, `[spec: REQ-203]`..`[spec: REQ-207]` |
| `clio/src/ipc/bindings.ts` | Autogenerado (`[repo: clio/src/ipc/bindings.ts:1]`) | Regenerado por `tauri-specta` con `sheetRead`, `sheetSave`, `EditorSettings` y `conflictResolvedEvent`. | `[repo: stacks/tauri.md:14-16]` |
| `clio/src/bridge/clioBridge.ts` | Extendido (`[repo: clio/src/bridge/clioBridge.ts:223-238]`) | Expone `readSheet(relPath)`, `saveSheet(relPath, bodyMarkdown, expectedHash)`, `onConflictResolved(handler)`, `onCloseRequested(handler)` y `destroyWindow()` (más soporte browser fallback coherente para Vitest/Playwright). | `[repo: stacks/tauri.md:49]`, `[contrato: §3.1]` |
| `clio/src/store/appStore.ts` | Extendido (`[repo: clio/src/store/appStore.ts:14-54]`) | Almacena `editorSettings: EditorSettings` hidratado en bootstrap y expone acciones `setPageWidth`, `setFocusMode`, `toggleTypewriterMode`, `toggleSmartTypography`, `toggleVimMode` persistidas vía `settings_update`. | `[spec: REQ-208]` |
| `clio/src/store/editorStore.ts` | **Nuevo** *(separa estado de edición activa y cola de autoguardado del árbol de carpetas)* | Gestiona `activeSheet` (`rel_path`, `disk_hash`, `read_only`, `frontmatter_malformed`), `saveStatus` (`idle`/`saving`/`saved`/`error`), `isDirty`, `liveWordCount`, `typingFadeActive`, `closeConfirmOpen`, cola secuencial de guardado por `rel_path` con *debounce* 800 ms + *flush* obligatorio y reconciliación ante `fs://workspace-delta` (adopta si limpia, protege y dispara conflicto si sucia). | `[repo: docs/contracts/state.md:17,32-35]`, `[spec: REQ-209]`..`[spec: REQ-213]` |
| `clio/src/editor/extensions/markdownXl.ts` | **Nuevo** *(no existe motor de decoraciones CM6)* | `ViewPlugin` sobre árbol sintáctico `@lezer/markdown` + regex acotado por viewport para escalar `#..######`, atenuar/ocultar delimitadores `*`, `_`, `**`, `~~`, `>` fuera de la línea/selección activa, estilizar `%%...%%`, `{++...++}`, `[^n]`, `[@clave]` (revelando sintaxis al situar cursor) y estilizar bloques cercados Markdown como cajas *LitRPG* en IBM Plex Mono. | `[spec: REQ-203]`, `[spec: REQ-204]` |
| `clio/src/editor/extensions/smartTypography.ts` | **Nuevo** *(reemplaza `neo/app/typing-rules.js` y `neo/app/litrpg.js`)* | `EditorView.inputHandler` inmune a pegado masivo e IME (`view.composing`): tabla `QUOTE_STYLES` por idioma, `--` → `—` (y `–` / `—` en `de`), `...` → `…`, `[[` al inicio de línea → bloque cercado Markdown estándar (` ```\n\n``` `), reversible con `Ctrl+Z`. | `[spec: REQ-204]`, `[repo: neo/app/typing-rules.js:785-800]`, `[repo: neo/app/litrpg.js:15-48]` |
| `clio/src/editor/extensions/typewriterFocus.ts` | **Nuevo** *(reemplaza lógica de scroll/foco de NEO)* | `ViewPlugin` + `EditorView.scrollMargins` para centrado vertical suave (*Typewriter*) y `Decoration.mark`/`Decoration.line` para atenuación *Focus Mode* (`off`/`paragraph`/`sentence`). | `[spec: REQ-205]` |
| `clio/src/editor/extensions/searchAndVim.ts` | **Nuevo** *(reemplaza `neo/app/vim.js` y `neo/app/find.js`)* | Configura `@codemirror/search` (`Ctrl+F`/`Ctrl+H`) con estilo tokens Clio y `@replit/codemirror-vim` dentro de un `Compartment` conmutable sin bloquear `Ctrl+K`/`Ctrl+S`. | `[spec: REQ-206]`, `[spec: REQ-207]` |
| `clio/src/editor/EditorCanvas.tsx` | **Nuevo** *(contenedor imperativo aislado para CM6)* | Monta `EditorView` una sola vez, reconfigura extensiones en caliente vía `Compartment.reconfigure(...)` sin perder cursor ni scroll, gestiona `readOnly` en YAML malformado, emite conteo de palabras en vivo y activa el desvanecimiento de controles al teclear. | `[repo: docs/constitution.md:31]`, `[spec: REQ-201]`..`[spec: REQ-209]`, `[spec: REQ-214]` |
| `clio/src/components/shell/EditorStage.tsx` | Extendido (`[repo: clio/src/components/shell/EditorStage.tsx:1-174]`) | Reemplaza el renderizado estático de párrafos por `<EditorCanvas />`, mantiene estados vacíos/placeholder en nube/banner de YAML malformado (en solo lectura) e incorpora la píldora minimalista de palabras `tabular-nums` + estado de guardado. | `[spec: REQ-201]`, `[spec: REQ-202]`, `[spec: REQ-209]` |
| `clio/src/components/shell/UnsavedCloseDialog.tsx` | **Nuevo** *(decisión humana Fase 3 Opción B)* | Diálogo accesible (`@radix-ui/react-dialog`) al cerrar ventana con cambios pendientes: **Guardar y cerrar**, **Descartar cambios** o **Cancelar**. | `[spec: REQ-210]` |
| `clio/src/components/command/CommandPalette.tsx`, `TitleBar.tsx`, `AppShell.tsx`, `shortcuts.ts`, `styles/tokens.css` | Extendidos (`[repo: clio/src/components/command/CommandPalette.tsx:1]`, `[repo: clio/src/components/shell/TitleBar.tsx:1]`, `[repo: clio/src/lib/shortcuts.ts:1]`) | Añade sección "Editor" en `Ctrl+K`, atajo `Ctrl+S` (flush), intercepción de cierre en `TitleBar`/`AppShell`, atenuación periférica al teclear y estilos de tokens para CM6/Markdown XL/LitRPG. | `[spec: REQ-205]`, `[spec: REQ-208]`, `[spec: REQ-210]` |

---

## 3. Interfaces y Contratos

### 3.1 Comandos y Eventos IPC Nuevos (`[contrato: §3.1]` → se activarán en `docs/contracts/ipc.md`)

| Tipo | Identificador (`v1`) | Entrada | Salida (`Ok` / Payload) | Errores (`AppError`) | Capability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Comando | `sheet_read` | `rel_path: String` | `SheetDocument` | `NotFound`, `CloudPlaceholder`, `InvalidPath`, `PermissionDenied`, `Internal` | `default` (`allow-sheet-read`) |
| Comando | `sheet_save` | `rel_path: String, body_markdown: String, expected_hash: String` | `SheetSaveResult` | `NotFound`, `InvalidPath`, `MalformedFrontmatter`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-sheet-save`) |
| Evento | `fs://conflict-resolved` (`ConflictResolvedEvent`) | *(emitido por Rust)* | `ConflictResolvedEvent { original_rel_path, conflict_rel_path, conflict_file_name }` | — | `default` |

> **Nota de compatibilidad:** `sheet_read_preview` (`v1`) se conserva intacto en `commands/workspace.rs`, `lib.rs` y `capabilities/default.json`.

### 3.2 Contratos de Tipos Serializables (`[contrato: §3.2]`)

- **`PageWidth`:** `"regular" | "wide" | "wider"` (default: `"regular"`).
- **`FocusMode`:** `"off" | "paragraph" | "sentence"` (default: `"off"`).
- **`EditorSettings`:** `{ page_width: PageWidth, typewriter_mode: bool, focus_mode: FocusMode, smart_typography: bool, vim_mode: bool }` (defaults: `regular`, `false`, `off`, `true`, `false`).
- **`UserSettings` / `SettingsPatch`:** añade `#[serde(default)] pub editor: EditorSettings` en `UserSettings` y `#[serde(default)] pub editor: Option<EditorSettings>` en `SettingsPatch`.
- **`SheetDocument`:** `{ summary: SheetSummary, body_markdown: String, disk_hash: String, read_only: bool }`.
- **`SheetSaveOutcome`:** `"saved" | "conflict_resolved"`.
- **`SheetSaveResult`:** `{ outcome: SheetSaveOutcome, new_hash: String, summary: SheetSummary, snapshot: WorkspaceSnapshot, conflict_rel_path: Option<String> }`.
- **`ConflictResolvedEvent`:** `{ original_rel_path: String, conflict_rel_path: String, conflict_file_name: String }`.

### 3.3 Variantes de `AppError` Activadas (`[contrato: §3.3]`)

Se pasa a `ACTIVO` en `docs/error-taxonomy.md`:
- `ConcurrentConflict` (`SYNC_CONFLICT_DETECTED`, `ErrorCategory::Sync`, `recoverable: true`).

### 3.4 Superficie de Capabilities (`clio/src-tauri/capabilities/default.json` — `[contrato: §3.4]`)

- Se añaden únicamente `allow-sheet-read`, `allow-sheet-save` y `core:window:allow-destroy` (para cerrar tras confirmar en `UnsavedCloseDialog`). **Sin plugins nuevos ni acceso `fs` genérico desde el frontend.**

---

## 4. Modelo de Datos y Flujo de Estado

1. **Lectura y apertura (`REQ-201`, `REQ-202`):**
   - Al seleccionar una hoja en `workspaceStore`, si la hoja anterior está `isDirty`, primero se ejecuta `editorStore.flushActiveSheet()` en secuencia.
   - `editorStore.openSheet(relPath)` invoca `clioBridge.readSheet(relPath)` con un `requestSeq` monotónico (descartando respuestas obsoletas si el usuario cambia rápido de hoja).
   - Si `frontmatter_malformed = true`, `read_only = true` bloquea toda edición en `EditorCanvas` y muestra el banner de reparación de YAML.
2. **Escritura y autoguardado (`REQ-209`, `REQ-210`, `REQ-213`):**
   - Cada transacción de documento en `CodeMirror 6` actualiza `liveWordCount`, activa `typingFadeActive` (se limpia al mover el ratón) y programa un temporizador *debounce* de 800 ms.
   - Al expirar el *debounce* (o al pulsar `Ctrl+S`, cambiar de hoja o evento `window.blur`), `editorStore` encola `saveSheet(rel_path, body_markdown, expected_hash)` secuencialmente por `rel_path`.
   - En Rust, `save_sheet` lee el archivo actual en disco, calcula su `actual_hash`, rechaza con `MalformedFrontmatter` si la cabecera está rota, y si el contenido final es idéntico al disco no reescribe. Si `actual_hash == expected_hash`, reensambla `raw_frontmatter_prefix + body_markdown`, escribe atómicamente vía `NamedTempFile` + `sync_all` + `persist`, registra la huella en `WriteFingerprintRegistry` y actualiza `sheets_index`.
   - Si falla con `PermissionDenied`/`AtomicWriteFailed`/`CloudPlaceholder`, `editorStore` conserva `isDirty = true`, establece `saveStatus = 'error'` y muestra un toast discreto recuperable en `sonner`.
3. **Sincronización externa y conflictos (`REQ-211`, `REQ-212`):**
   - **Caso A (hoja limpia + `fs://workspace-delta`):** `editorStore` detecta que la hoja activa cambió en disco y `!isDirty`; vuelve a invocar `readSheet(relPath)` y actualiza el documento en CM6 preservando la posición de scroll.
   - **Caso B (hoja sucia + divergencia en disco):** Al ejecutar `save_sheet` (o ante un evento externo sobre hoja `isDirty`), Rust detecta `actual_hash != expected_hash`: escribe atómicamente los bytes actuales del disco (versión externa) en `<stem> (conflicto YYYY-MM-DD HH-MM-SS).md` (con sufijo incremental si colisiona en el mismo segundo), escribe atómicamente la versión local del autor en el archivo original, registra ambas huellas en `WriteFingerprintRegistry`, emite `fs://conflict-resolved` y retorna `SheetSaveOutcome::ConflictResolved` con el nuevo `disk_hash`.
4. **Confirmación de cierre (`REQ-210`):**
   - Al pulsar el botón cerrar de `TitleBar` o dispararse `onCloseRequested` de la ventana nativa: si `!isDirty` se cierra de inmediato; si `isDirty` se previene el cierre y se abre `UnsavedCloseDialog` con opciones *Guardar y cerrar* (ejecuta flush y cierra solo si tiene éxito), *Descartar cambios* (cierra) o *Cancelar*.

---

## 5. Estrategia de Pruebas y Evidencia RED

Cada requisito EARS tiene al menos una prueba nombrada que se ejecutará en estado **RED** antes de implementar producción:

| Requisito | Suite / Runner | Prueba nombrada (RED → GREEN) | Qué demuestra |
| :--- | :--- | :--- | :--- |
| `REQ-201` | Rust (`cargo test`) | `sheet_read_isolates_yaml_and_returns_disk_hash` | Aislamiento de YAML y retorno de `disk_hash` SHA-256. |
| `REQ-202` | Rust + Vitest | `sheet_save_rejects_malformed_frontmatter` + `editor-readonly-malformed-yaml.test.tsx` | Solo lectura en UI, aviso de reparación y cero mutación en disco. |
| `REQ-203` | Vitest | `markdown-xl-decorations.test.ts` | Encabezados escalados, delimitadores atenuados fuera del cursor, sintaxis revelada en cursor y cero marcas en el texto plano. |
| `REQ-204` | Vitest | `smart-typography-and-litrpg.test.ts` | Comillas por idioma, `--`→`—` (`–` en `de`), `...`→`…`, `[[`→bloque cercado Markdown, `Ctrl+Z` reversible e inmunidad a pegado/IME. |
| `REQ-205` | Vitest | `typewriter-focus-and-fade.test.tsx` | Clases/estados de Typewriter, Focus (`off`/`paragraph`/`sentence`), 3 anchos de página y desvanecimiento al teclear. |
| `REQ-206` | Vitest | `vim-mode-compartment.test.tsx` | Activación en caliente de Vim, transición normal/insert y coexistencia con `Ctrl+K`. |
| `REQ-207` | Vitest | `editor-search-replace.test.tsx` | Apertura de búsqueda (`Ctrl+F`/`Ctrl+H`), reemplazo y texto guardado sin residuos. |
| `REQ-208` | Rust + Vitest | `settings_store_deserializes_legacy_stage1_without_editor_field` + `editor-preferences-palette.test.tsx` | Retrocompatibilidad de `settings.json`, toggles en `Ctrl+K` sin perder cursor y persistencia. |
| `REQ-209` | Vitest | `editor-status-pill.test.tsx` | Contador en vivo `tabular-nums` y transiciones `guardado`/`guardando`/`error`. |
| `REQ-210` | Rust + Vitest | `sheet_save_preserves_unknown_yaml_and_suppresses_echo` + `autosave-flush-and-close-dialog.test.tsx` | Debounce 800 ms, flush al cambiar hoja/`Ctrl+S`/blur, diálogo al cerrar sucio, YAML intacto y huella registrada. |
| `REQ-211` | Vitest | `external-reload-clean-sheet.test.tsx` | Recarga silenciosa de hoja limpia ante `fs://workspace-delta` preservando scroll. |
| `REQ-212` | Rust + Vitest | `sheet_save_resolves_concurrent_conflict_with_sibling_file` + `conflict-notification.test.tsx` | Creación atómica de hoja gemela con versión externa, preservación del borrador local y evento/toast `fs://conflict-resolved`. |
| `REQ-213` | Vitest | `save-error-recovery.test.tsx` | Preservación íntegra del borrador en memoria ante fallo de escritura y guardado exitoso al reintentar. |
| `REQ-214` | Vitest + Playwright | `large-document-100k-words.test.ts` + `clio/e2e/stage2-editor.spec.ts` | Carga/edición fluida de 100,000 palabras + flujo E2E completo de escritura, preferencias y persistencia. |

---

## 6. Secuenciación y Dependencias (DAG)

1. **Bloque 1 — Contratos Rust, `EditorSettings` y `AppError`:** Extender `settings.rs`, `error.rs`, `workspace.rs`, `markdown_parser.rs` (preservación de prefijo YAML crudo) y `write_fingerprints.rs` (`hash_hex`).
2. **Bloque 2 — Servicios y Comandos IPC Rust:** Implementar `read_sheet` y `save_sheet` (con protocolo de conflictos no destructivo) en `workspace_service.rs`, exponer `sheet_read`/`sheet_save`/`ConflictResolvedEvent` en `commands/workspace.rs`, `lib.rs`, `build.rs`, `capabilities/default.json` y regenerar `bindings.ts` + actualizar `docs/contracts/ipc.md` y `docs/error-taxonomy.md`.
3. **Bloque 3 — Puente Frontend y Stores:** Instalar paquetes CodeMirror 6 en `clio/package.json`, ampliar `clioBridge.ts`, `appStore.ts` (preferencias de editor) y crear `editorStore.ts` (cola secuencial 800 ms, flush, reconciliación limpia/sucia y cierre).
4. **Bloque 4 — Extensiones modulares CodeMirror 6:** Implementar `markdownXl.ts`, `smartTypography.ts`, `typewriterFocus.ts` y `searchAndVim.ts`.
5. **Bloque 5 — Lienzo, Píldora, Paleta y Confirmación de Cierre:** Implementar `EditorCanvas.tsx`, integrar en `EditorStage.tsx` (solo lectura YAML malformado + píldora), añadir `UnsavedCloseDialog.tsx`, `CommandPalette.tsx`, `TitleBar.tsx`, `AppShell.tsx`, `shortcuts.ts` y estilos en `tokens.css`.
6. **Bloque 6 — Rendimiento 100k, E2E y Auditoría Fase 7:** Fixture 100,000 palabras, Playwright E2E, suite completa (`cargo test`, `clippy`, `fmt`, `vitest`, `typecheck`, `build`) y retiro Lote 2 en Fase 8.

---

## 7. Riesgos y Decisiones Abiertas

| Riesgo | Mitigación en el plan | Responsable / Plazo |
| :--- | :--- | :--- |
| Recreación accidental de `EditorView` ante cambios de estado React 19 | Instancia imperativa montada una sola vez en `EditorCanvas.tsx` con `Compartment.reconfigure(...)` | Agente / Bloque 5 |
| Condiciones de carrera al cambiar rápido de hoja durante `sheet_save` | Flush secuencial previo al cambio + `requestSeq` monotónico + `WriteFingerprintRegistry` | Agente / Bloque 3 |
| Interferencia de `smartTypography` con IME o pegado masivo | Intercepción exclusiva en `inputHandler` verificando `!view.composing` y excluyendo eventos de pegado; si surge un borde con algún IME específico no reproducible en CI, registrar en `docs/debt-register.md` | Agente / Bloque 4 |
| Conflictos de atajos entre `@replit/codemirror-vim` y atajos globales (`Ctrl+K`, `Ctrl+S`) | Registrar atajos globales en fase de captura/ventana o con prioridad superior al keymap de Vim | Agente / Bloque 4–5 |

*Decisiones abiertas bloqueantes:* **Ninguna** (todas resueltas en Fases 1 y 3).

---

## 8. Matriz de Trazabilidad Obligatoria (`REQ → AC → Plan → Tarea`)

| REQ | AC | Sección del Plan | Tareas previstas (`tasks.md`) |
| :--- | :--- | :--- | :--- |
| `REQ-201` | `AC-201` | §2.1, §3.1, §3.2, §4.1 | `T-202`, `T-205`, `T-210` |
| `REQ-202` | `AC-202` | §2.1, §2.2, §4.1 | `T-202`, `T-203`, `T-210` |
| `REQ-203` | `AC-203` | §2.2, §5 | `T-206`, `T-210` |
| `REQ-204` | `AC-204` | §1, §2.2, §5 | `T-207`, `T-210` |
| `REQ-205` | `AC-205` | §2.1, §2.2, §5 | `T-201`, `T-208`, `T-210`, `T-211` |
| `REQ-206` | `AC-206` | §2.1, §2.2, §5 | `T-201`, `T-209`, `T-211` |
| `REQ-207` | `AC-207` | §2.2, §5 | `T-209` |
| `REQ-208` | `AC-208` | §2.1, §2.2, §3.2, §5 | `T-201`, `T-205`, `T-211` |
| `REQ-209` | `AC-209` | §2.2, §4.2, §5 | `T-205`, `T-210` |
| `REQ-210` | `AC-210` | §2.1, §2.2, §3.1, §4.2, §4.4 | `T-203`, `T-204`, `T-205`, `T-212` |
| `REQ-211` | `AC-211` | §2.2, §4.3, §5 | `T-205`, `T-210` |
| `REQ-212` | `AC-212` | §2.1, §2.2, §3.1, §3.3, §4.3 | `T-203`, `T-204`, `T-205` |
| `REQ-213` | `AC-213` | §2.2, §4.2, §5 | `T-205`, `T-210` |
| `REQ-214` | `AC-214` | §5, §6 | `T-213` |

---

## 9. Checklist de Salida de Fase 4

- [x] Todos los requisitos (`REQ-201` a `REQ-214`) aparecen en arquitectura, contratos, flujo y estrategia de pruebas.
- [x] Cero rutas de archivo o nombres de API sin ancla (`[repo]`, `[spec]` o `[contrato]`).
- [x] Decisiones abiertas listadas (ninguna bloqueante pendiente).
- [x] El plan no contiene código de implementación.
- [x] Matriz de trazabilidad completa (`REQ → AC → Plan → Tareas`).
