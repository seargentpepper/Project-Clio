# Plan Técnico — Etapa 1: Motor de Carpetas Markdown, Metadatos No Invasivos y Vigilancia en Tiempo Real

> **Cumplimiento SDD (Fase 4):** Toda ruta, tipo, comando o afirmación técnica porta su ancla obligatoria (`[repo: ...]`, `[spec: REQ-XXX]` o `[contrato: §X]`). Este documento no contiene código de implementación.

---

## 0. Restricciones Globales

- **Carpeta de aplicación y retiro progresivo:** Todo el código nuevo vive en `clio/src-tauri/` y `clio/src/`; `neo/` no se edita (`[repo: AGENTS.md:40-44]`). Al cerrar Fase 7 de Etapa 1 se retira el **Lote 1** de `docs/neo-retirement.md` (`[repo: docs/neo-retirement.md:60-66]`).
- **Filosofía Explorador primero (cero invasión):** Abrir o indexar una carpeta **jamás** escribe archivos ocultos (`.order.json`, cachés ni encabezados YAML) ni modifica marcas de tiempo de `.md` existentes (`[spec: REQ-101]`, `[spec: REQ-103]`, `[spec: REQ-111]`).
- **Índice puro en memoria:** Sin `rusqlite` ni `.clio-cache.sqlite` (decisión humana `8B`); índice concurrente en `DashMap` (`[repo: docs/contracts/state.md:18]`, `[spec: REQ-102]`).
- **Presupuesto de rendimiento:** Escaneo e indexación de 200 `.md` en árbol anidado `< 300 ms` (`[spec: REQ-102]`); propagación de cambio externo en disco tras debounce `< 500 ms` (`[spec: REQ-107]`).
- **Seguridad y frontera Tauri v2 (`stacks/tauri.md`):**
  - Cero `unwrap()`/`expect()`/`panic!()` en comandos IPC (`[repo: stacks/tauri.md:11]`).
  - Todo I/O de disco y operaciones `trash`/`notify` dentro de `tokio::task::spawn_blocking` (`[repo: stacks/tauri.md:22]`).
  - Cero código `unsafe` (`[repo: docs/unsafe-register.md:3]`): detección de placeholders en la nube usando APIs 100% seguras de `std::os::windows::fs::MetadataExt` y `std::os::unix::fs::MetadataExt` (`[spec: REQ-106]`).
  - Autogeneración de tipos TS + eventos tipados con `tauri-specta` y alta simultánea de permisos en `build.rs` + `capabilities/default.json` (`[repo: stacks/tauri.md:14-16,32]`).
  - Toda invocación IPC/diálogo/evento encapsulada en `clio/src/bridge/clioBridge.ts` (`[repo: stacks/tauri.md:49]`).
- **Retrocompatibilidad de preferencias:** Extensión opcional de `UserSettings` (`schema_version = 1`) sin romper archivos `settings.json` creados en Etapa 0 (`[repo: clio/src-tauri/src/models/settings.rs:61-67]`, `[spec: REQ-112]`).

---

## 1. Contexto y Anclaje (*Technical Discovery*)

El descubrimiento sobre `clio/` y las pruebas legadas de `neo/` confirma las piezas reutilizables y las extensiones necesarias:

1. **Base IPC y `SettingsStore` existentes de Etapa 0:** `clio/src-tauri/src/lib.rs` ya gestiona `tauri_specta::Builder` (`[repo: clio/src-tauri/src/lib.rs:12-28]`) y `SettingsStore` atómico (`[repo: clio/src-tauri/src/services/settings_store.rs:93-138]`). Se extienden `UserSettings` y `SettingsPatch` (`[repo: clio/src-tauri/src/models/settings.rs:61-85]`) con `last_workspace_path` y `recent_workspaces` usando deserialización por defecto (`[spec: REQ-112]`).
2. **Taxonomía de errores existente:** `clio/src-tauri/src/error.rs` ya implementa `AppError` (`[repo: clio/src-tauri/src/error.rs:14-62]`). Se amplían `ErrorCategory` (`Metadata`, `Sync`) y las constructoras `not_found`, `cloud_placeholder`, `trash_failed`, `malformed_frontmatter` y `already_exists` (`[repo: docs/error-taxonomy.md:26-31]`, `[spec: REQ-104]`, `[spec: REQ-106]`, `[spec: REQ-109]`, `[spec: REQ-110]`).
3. **Oráculos de casos borde heredados de NEO (Lote 1):**
   - `neo/scripts/icloud.test.js` demuestra la detección no bloqueante de archivos sin bloques físicos (`size > 0 && blocks == 0`) (`[repo: neo/scripts/icloud.test.js:66-68]`), complementada en Windows con atributos `FILE_ATTRIBUTE_OFFLINE` / `FILE_ATTRIBUTE_RECALL_ON_DATA_ACCESS` / `FILE_ATTRIBUTE_RECALL_ON_OPEN` (`[spec: REQ-106]`).
   - `neo/scripts/power-loss.test.js` valida escrituras atómicas resistentes a cortes eléctricos (`[repo: neo/scripts/power-loss.test.js:3-5]`), cubiertas por `NamedTempFile` + `sync_all` + `persist` (`[spec: REQ-108]`).
4. **Paneles del cascarón Etapa 0 listos para conectarse a datos reales:** `LibrarySidebar.tsx`, `SheetListPane.tsx`, `EditorStage.tsx`, `InspectorDrawer.tsx` y `CommandPalette.tsx` (`[repo: clio/src/components/shell/AppShell.tsx:1-50]`) hoy renderizan datos estáticos de Etapa 0; en Etapa 1 se conectan a `workspaceStore.ts` sin romper ninguno de los 10 tests de Etapa 0 (`[spec: REQ-101]`, `[spec: REQ-112]`).

---

## 2. Arquitectura y Componentes

### 2.1 Componentes Backend en Rust (`clio/src-tauri/`) — `[contrato: §2.1]`

| Módulo / Ruta | Estado | Responsabilidad | Ancla / Origen |
| :--- | :--- | :--- | :--- |
| `clio/src-tauri/Cargo.toml` | Extendido (`[repo: clio/src-tauri/Cargo.toml:1]`) | Añade `tauri-plugin-dialog`, `notify`, `notify-debouncer-full`, `serde_yml`, `pulldown-cmark`, `unicode-segmentation`, `dashmap`, `sha2`, `trash`, `walkdir`. | `[contrato: §2.1]`, `[spec: REQ-101]`..`[spec: REQ-110]` |
| `clio/src-tauri/build.rs` y `capabilities/default.json` | Extendidos (`[repo: clio/src-tauri/build.rs:1]`, `[repo: clio/src-tauri/capabilities/default.json:1]`) | Registra los 6 comandos nuevos en `AppManifest` y añade `dialog:allow-open` + permisos `allow-*` explícitos en `default.json`. | `[contrato: §3.4]`, `[repo: stacks/tauri.md:32]` |
| `clio/src-tauri/src/error.rs` | Extendido (`[repo: clio/src-tauri/src/error.rs:1]`) | Añade categorías `Sync`, `Metadata` y variantes `not_found`, `cloud_placeholder`, `trash_failed`, `malformed_frontmatter`, `already_exists`. | `[repo: docs/error-taxonomy.md:26-31]` |
| `clio/src-tauri/src/models/settings.rs` | Extendido (`[repo: clio/src-tauri/src/models/settings.rs:61]`) | Agrega campos opcionales retrocompatibles `last_workspace_path` y `recent_workspaces`. | `[spec: REQ-112]` |
| `clio/src-tauri/src/models/workspace.rs` | **Nuevo** *(no existe dominio de árbol de carpetas/hojas)* | Estructuras serializables: `SheetMetadata`, `SheetSummary`, `SheetPreview`, `FolderNode`, `WorkspaceSnapshot`, `WorkspaceDeltaEvent`. | `[contrato: §3.2]`, `[spec: REQ-101]`..`[spec: REQ-112]` |
| `clio/src-tauri/src/services/path_guard.rs` | **Nuevo** *(no existe validación de contención de rutas en workspace)* | Valida nombres de segmento único (sin `..`, separadores, bytes nulos ni nombres reservados de Windows), normaliza rutas relativas POSIX (`/`) y garantiza contención estricta dentro del `root_path` canonizado. | `[spec: REQ-108]`, `[spec: REQ-109]`, `[spec: REQ-110]`, `[repo: docs/constitution.md:38]` |
| `clio/src-tauri/src/services/ignore_rules.rs` | **Nuevo** *(no existe filtro de sincronizadores/ocultos)* | Reglas deterministas para excluir `.git`, `.clio`, `node_modules`, `.stfolder`, `.stignore`, `.DS_Store`, `desktop.ini`, `*.tmp`, `*.bak`, `*.syncthing.*.tmp`, `.tmp.drivedownload`, `.tmp.driveupload` y detectar extensiones `.md`/`.markdown`. | `[spec: REQ-105]` |
| `clio/src-tauri/src/services/cloud_guard.rs` | **Nuevo** *(reemplaza `cloudOnlyAmong` de NEO)* | Detección 100% segura (`0 unsafe`) de marcadores virtuales de OneDrive/Google Drive en Windows (`FILE_ATTRIBUTE_OFFLINE` / `RECALL_ON_DATA_ACCESS` / `RECALL_ON_OPEN`) e iCloud en Unix (`len > 0 && blocks == 0`), con rasgo inyectable para tests deterministas. | `[spec: REQ-106]`, `[repo: neo/scripts/icloud.test.js:66-68]` |
| `clio/src-tauri/src/services/markdown_parser.rs` | **Nuevo** *(no existe analizador Markdown/YAML)* | Separa cabecera `--- YAML ---` (CRLF/LF), deserializa `SheetMetadata` vía `serde_yml` con fallback seguro `frontmatter_malformed`, extrae título (`#`) y extracto plano `<= 160` chars vía `pulldown-cmark` y cuenta palabras vía `unicode-segmentation`. | `[spec: REQ-103]`, `[spec: REQ-104]` |
| `clio/src-tauri/src/services/order_resolver.rs` | **Nuevo** *(no existe ordenamiento natural + `.order.json`)* | Lee `.order.json` solo si existe (sin crear nunca el archivo), ordena entradas declaradas primero y aplica comparador alfabético natural (`cap-2 < cap-10`) al resto. | `[spec: REQ-111]` |
| `clio/src-tauri/src/services/write_fingerprints.rs` | **Nuevo** *(prevención de bucles `notify`)* | Tabla concurrente `DashMap<PathBuf, FingerprintEntry>` (`sha256` + instante con TTL de 2 s) para descartar ecos propios del observador de disco. | `[spec: REQ-108]`, `[repo: docs/contracts/state.md:28]` |
| `clio/src-tauri/src/services/workspace_service.rs` | **Nuevo** *(núcleo de indexación y mutaciones de Etapa 1)* | Mantiene `root_path` activo, índice `DashMap<String, SheetSummary>` + árbol `FolderNode`, operaciones atómicas `open`, `read_preview`, `create_folder`, `create_sheet`, `rename_item`, `trash_item` (con `TrashProvider` inyectable para simular fallos en test). | `[spec: REQ-101]`..`[spec: REQ-112]` |
| `clio/src-tauri/src/services/workspace_watcher.rs` | **Nuevo** *(vigilancia en vivo)* | Envoltorio sobre `notify-debouncer-full` (`250 ms`), descarta rutas ignoradas y *Write Fingerprints*, reindexa el cambio y emite `WorkspaceDeltaEvent` (`fs://workspace-delta`). | `[spec: REQ-107]`, `[spec: REQ-108]` |
| `clio/src-tauri/src/commands/workspace.rs` | **Nuevo** *(comandos IPC de dominio workspace)* | Expone los 6 comandos `async` delegando todo I/O a `spawn_blocking`. | `[contrato: §3.1]`, `[repo: stacks/tauri.md:22]` |

### 2.2 Componentes Frontend en TypeScript + React 19 (`clio/src/`) — `[contrato: §2.2]`

| Módulo / Ruta | Estado | Responsabilidad | Ancla / Origen |
| :--- | :--- | :--- | :--- |
| `clio/package.json` | Extendido (`[repo: clio/package.json:1]`) | Añade `@tauri-apps/plugin-dialog`. | `[contrato: §3.4]` |
| `clio/src/ipc/bindings.ts` | Autogenerado (`[repo: clio/src/ipc/bindings.ts:1]`) | Regenerado automáticamente con `tauri-specta` incluyendo los 6 comandos y el evento `WorkspaceDeltaEvent`. | `[repo: stacks/tauri.md:14-16]` |
| `clio/src/bridge/clioBridge.ts` | Extendido (`[repo: clio/src/bridge/clioBridge.ts:1]`) | Agrega `pickWorkspaceFolder`, `openWorkspace`, `readSheetPreview`, `createFolder`, `createSheet`, `renameItem`, `trashItem` y suscripción tipada `onWorkspaceDelta`. | `[repo: stacks/tauri.md:49]` |
| `clio/src/store/workspaceStore.ts` | **Nuevo** *(separa estado de espacio de trabajo del estado de app/layout)* | Store `zustand`: `rootPath`, `rootName`, `folders`, `sheets`, `selectedFolderPath`, `selectedSheetPath`, `activePreview`, acciones CRUD con avisos discretos `sonner` en error y reconciliación ante `fs://workspace-delta`. | `[repo: docs/contracts/state.md:17-20]`, `[spec: REQ-101]`, `[spec: REQ-107]`, `[spec: REQ-112]` |
| `clio/src/components/shell/LibrarySidebar.tsx` | Extendido (`[repo: clio/src/components/shell/LibrarySidebar.tsx:1]`) | Renderiza árbol recursivo real de carpetas con contadores `tabular-nums`, botón "Abrir carpeta…" y acciones contextuales crear carpeta / renombrar / papelera. | `[spec: REQ-101]`, `[spec: REQ-108]`, `[spec: REQ-109]`, `[spec: REQ-110]` |
| `clio/src/components/shell/SheetListPane.tsx` | Extendido (`[repo: clio/src/components/shell/SheetListPane.tsx:1]`) | Renderiza tarjetas reales de `SheetSummary` (título, extracto `<= 160` chars, palabras `tabular-nums`, etiquetas, insignias discretas de nube/YAML malformado) + acciones nueva hoja / renombrar / papelera. | `[spec: REQ-103]`, `[spec: REQ-104]`, `[spec: REQ-106]`, `[spec: REQ-108]` |
| `clio/src/components/shell/EditorStage.tsx` | Extendido (`[repo: clio/src/components/shell/EditorStage.tsx:1]`) | Muestra el estado vacío "Abrir carpeta…" si no hay proyecto, el aviso no bloqueante si es `CloudPlaceholder`, o la vista de lectura limpia de `activePreview` (más aviso discreto si `frontmatter_malformed`). | `[spec: REQ-104]`, `[spec: REQ-106]`, `[spec: REQ-112]` |
| `clio/src/components/shell/InspectorDrawer.tsx` | Extendido (`[repo: clio/src/components/shell/InspectorDrawer.tsx:1]`) | Conecta conteo real de palabras, caracteres, meta (`goal`) del YAML y etiquetas de la hoja seleccionada. | `[spec: REQ-103]`, `[spec: REQ-112]` |
| `clio/src/components/command/CommandPalette.tsx` y `TitleBar.tsx` | Extendidos (`[repo: clio/src/components/command/CommandPalette.tsx:1]`, `[repo: clio/src/components/shell/TitleBar.tsx:1]`) | Miga de pan real (`Carpeta / Hoja`) en `TitleBar` y acción `"Open Folder…"` en `CommandPalette` (`Ctrl+K`). | `[spec: REQ-101]`, `[spec: REQ-112]` |
| `clio/src/main.tsx` | Extendido (`[repo: clio/src/main.tsx:1]`) | Al hidratar `app_bootstrap`, si `settings.last_workspace_path` existe, dispara `workspaceStore.openWorkspace(path)` (recuperando silenciosamente al estado vacío si ya no existe en disco). | `[spec: REQ-112]` |
| `clio/src/__tests__/` y `clio/e2e/stage1-workspace.spec.ts` | Extendidos (`[repo: clio/src/__tests__/setup.ts:1]`) | Tests unitarios/componentes de Vitest y E2E de flujo completo de carpetas reales. | `[contrato: §5]` |

---

## 3. Interfaces y Contratos

### 3.1 Comandos y Eventos IPC Nuevos (`[contrato: §3.1]` → se activarán en `docs/contracts/ipc.md`)

| Tipo | Identificador (`v1`) | Entrada | Salida (`Ok` / Payload) | Errores (`AppError`) | Capability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Comando | `workspace_open` | `root_path: String` | `WorkspaceSnapshot` | `NotFound`, `PermissionDenied`, `InvalidPath`, `Internal` | `default` (`allow-workspace-open`) |
| Comando | `sheet_read_preview` | `rel_path: String` | `SheetPreview` | `NotFound`, `CloudPlaceholder`, `InvalidPath`, `PermissionDenied`, `Internal` | `default` (`allow-sheet-read-preview`) |
| Comando | `fs_create_folder` | `parent_rel_path: String, name: String` | `WorkspaceSnapshot` | `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-create-folder`) |
| Comando | `fs_create_sheet` | `parent_rel_path: String, name: String` | `CreateSheetResult` (`{ snapshot, created_rel_path }`) | `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-create-sheet`) |
| Comando | `fs_rename_item` | `rel_path: String, new_name: String` | `RenameItemResult` (`{ snapshot, new_rel_path }`) | `InvalidPath`, `NotFound`, `AlreadyExists`, `PermissionDenied`, `Internal` | `default` (`allow-fs-rename-item`) |
| Comando | `fs_trash_item` | `rel_path: String` | `WorkspaceSnapshot` | `InvalidPath`, `NotFound`, `TrashFailed`, `Internal` | `default` (`allow-fs-trash-item`) |
| Evento | `fs://workspace-delta` | *(emitido por Rust)* | `WorkspaceDeltaEvent` (`{ snapshot, changed_paths: Vec<String> }`) | — | `default` |

### 3.2 Contratos de Tipos Serializables (`[contrato: §3.2]`)

- **`SheetMetadata`:** `{ id: Option<String>, goal: Option<u32>, keywords: Vec<String>, synopsis: Option<String>, status: Option<String>, bibliography: Option<String>, csl_style: Option<String>, created_at: Option<String> }`.
- **`SheetSummary`:** `{ rel_path: String, folder_rel_path: String, file_name: String, title: String, excerpt: String, word_count: u32, char_count: u32, modified_ms: u64, metadata: SheetMetadata, frontmatter_malformed: bool, is_cloud_placeholder: bool }`.
- **`SheetPreview`:** `{ summary: SheetSummary, body_markdown: String }`.
- **`FolderNode`:** `{ rel_path: String, name: String, children: Vec<FolderNode>, sheet_count: u32, total_sheet_count: u32 }`.
- **`WorkspaceSnapshot`:** `{ root_path: String, root_name: String, tree: FolderNode, sheets: Vec<SheetSummary> }`.
- **`UserSettings` (extensión retrocompatible `schema_version = 1`):** agrega `last_workspace_path: Option<String>` y `recent_workspaces: Vec<String>` (máximo 10 rutas únicas más recientes).

### 3.3 Nuevas Variantes de `AppError` Activadas (`[contrato: §3.3]`)

Se pasan a `ACTIVO` en `docs/error-taxonomy.md`:
- `NotFound` (`IO_NOT_FOUND`, `recoverable: true`)
- `CloudPlaceholder` (`SYNC_CLOUD_PLACEHOLDER`, `recoverable: true`)
- `TrashFailed` (`IO_TRASH_FAILED`, `recoverable: true`)
- `MalformedFrontmatter` (`METADATA_YAML_INVALID`, `recoverable: true`)
- `AlreadyExists` (`IO_ALREADY_EXISTS`, `recoverable: true`) — nueva variante para colisiones seguras al crear o renombrar (`[spec: REQ-108]`, `[spec: REQ-109]`).

### 3.4 Superficie de Capabilities (`clio/src-tauri/capabilities/default.json` — `[contrato: §3.4]`)

- Se añaden únicamente `dialog:allow-open` (aprobado en Fase 1 Q7) y los 6 permisos de comando propio (`allow-workspace-open`, `allow-sheet-read-preview`, `allow-fs-create-folder`, `allow-fs-create-sheet`, `allow-fs-rename-item`, `allow-fs-trash-item`). **Sin acceso `fs` genérico desde el frontend.**

---

## 4. Modelo de Datos y Flujo de Estado

1. **Fuente de verdad en disco:** El árbol de carpetas y los archivos `.md` reales son la única fuente de verdad (`[repo: docs/contracts/state.md:17-19]`). El `DashMap` en Rust y `workspaceStore` en React son proyecciones derivadas descartables.
2. **Flujo de apertura (`REQ-101`, `REQ-102`, `REQ-112`):**
   - El usuario elige carpeta vía `clioBridge.pickWorkspaceFolder()` (diálogo nativo) o al arrancar se toma `settings.last_workspace_path`.
   - `workspace_open` canoniza `root_path`, recorre el árbol con `walkdir` podando rutas de `ignore_rules`, detecta placeholders con `cloud_guard`, parsea encabezados/palabras con `markdown_parser`, ordena cada nivel con `order_resolver`, levanta `WorkspaceWatcher` y guarda `last_workspace_path` en `SettingsStore`.
   - Si en el arranque automático la última ruta guardada ya no existe (`NotFound`), el frontend limpia la selección sin mostrar error bloqueante y presenta el botón "Abrir carpeta…".
3. **Flujo de vigilancia y supresión de ecos (`REQ-107`, `REQ-108`):**
   - Toda creación o renombrado desde Clio registra su huella `{ path, sha256, timestamp }` en `WriteFingerprintRegistry` antes de tocar disco.
   - Cuando `notify-debouncer-full` entrega un lote de eventos tras `250 ms`, `WorkspaceWatcher` filtra rutas de `ignore_rules` y descarta cualquier evento cuyo `path` y `sha256` actual coincidan con una huella vigente (`< 2 s`).
   - Si persiste al menos un cambio externo real, reindexa la rama/archivo en memoria y emite `fs://workspace-delta`. `workspaceStore` actualiza el árbol y, si `selectedSheetPath` está en `changed_paths`, refresca `sheet_read_preview` al instante.

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED Previa)

| `REQ-*` | Nivel | Nombre de prueba previsto | Cómo falla en RED antes de implementar |
| :--- | :--- | :--- | :--- |
| `REQ-101` | Rust (`cargo test`) | `workspace_open_scans_nested_tree_without_modifying_any_file` | Falla porque `workspace_open` aún no escanea subcarpetas o retorna error de stub. |
| `REQ-102` | Rust (`cargo test`) | `workspace_open_indexes_200_nested_markdown_files_under_300ms` | Falla contra 200 `.md` en 40 subdirectorios antes de optimizar el recorrido y `WorkspaceIndex`. |
| `REQ-103` | Rust (`cargo test`) | `markdown_parser_extracts_title_excerpt_words_and_yaml_non_invasively` | Falla porque el parser stub devuelve título/extracto/palabras vacíos. |
| `REQ-104` | Rust (`cargo test`) | `markdown_parser_handles_malformed_yaml_without_corrupting_file` | Falla al exigir `frontmatter_malformed == true`, cuerpo legible y archivo original intacto. |
| `REQ-105` | Rust (`cargo test`) | `ignore_rules_excludes_hidden_system_and_sync_temp_artifacts` | Falla porque `should_ignore` aún no excluye `.git`, `.stfolder`, `*.syncthing.*.tmp`, `.tmp.drivedownload`, etc. |
| `REQ-106` | Rust (`cargo test`) | `cloud_guard_marks_placeholder_without_blocking_scan` | Falla al inyectar un `CloudDetector` simulando archivo remoto y exigir `is_cloud_placeholder == true` sin error de escaneo. |
| `REQ-107` | Rust integración (`cargo test`) | `workspace_watcher_detects_external_create_modify_rename_delete_under_500ms` | Falla al crear, modificar, renombrar y borrar archivos en `TempDir` externo y esperar el delta emitido. |
| `REQ-108` | Rust (`cargo test`) | `fs_create_folder_and_sheet_writes_atomically_validates_path_and_suppresses_echo` | Falla al crear carpeta/hoja, rechazar `../escape` y comprobar supresión de huella en `WriteFingerprintRegistry`. |
| `REQ-109` | Rust (`cargo test`) | `fs_rename_item_renames_safely_and_rejects_collisions_or_traversal` | Falla al renombrar archivo válido y exigir rechazo `AlreadyExists` / `InvalidPath` conservando el original. |
| `REQ-110` | Rust (`cargo test`) | `fs_trash_item_moves_to_trash_and_preserves_file_on_trash_failure` | Falla al verificar delegación a `TrashProvider` y preservación intacta + `AppError::trash_failed` cuando el proveedor falla. |
| `REQ-111` | Rust (`cargo test`) | `order_resolver_respects_order_json_and_uses_natural_sort_without_creating_files` | Falla al verificar `cap-2.md < cap-10.md` sin crear `.order.json` y respeto de `.order.json` existente con nuevos al final. |
| `REQ-112` | Vitest + Playwright | `workspace_ui_loads_tree_renders_sheet_preview_and_reopens_last_folder` / `e2e/stage1-workspace.spec.ts` | Falla al montar `AppShell` conectado a `workspaceStore`, abrir carpeta, leer hoja seleccionada y recuperar estado limpio si la última ruta desapareció. |

---

## 6. Secuenciación, Dependencias y Retiro de `neo/` (Lote 1)

### 6.1 Grafo Acíclico de Construcción (`T-101` → `T-112`)
1. **`T-101`** — Añadir crates de Etapa 1, `ignore_rules` (`REQ-105`) y `path_guard`.
2. **`T-102`** — Implementar `markdown_parser` para extracción no invasiva (`REQ-103`). *(Depende de `T-101`)*.
3. **`T-103`** — Implementar tolerancia segura a YAML malformado (`REQ-104`). *(Depende de `T-102`)*.
4. **`T-104`** — Implementar `order_resolver` (orden natural + `.order.json` sin contaminación) (`REQ-111`). *(Depende de `T-101`)*.
5. **`T-105`** — Implementar `cloud_guard` seguro (`0 unsafe`) para marcadores virtuales de nube (`REQ-106`). *(Depende de `T-101`)*.
6. **`T-106`** — Implementar `WorkspaceService` (`DashMap`), `workspace_open` + `dialog:allow-open` y escaneo no invasivo (`REQ-101`, `REQ-102`). *(Depende de `T-103`, `T-104`, `T-105`)*.
7. **`T-107`** — Implementar `WriteFingerprintRegistry` y comandos `fs_create_folder` / `fs_create_sheet` atómicos (`REQ-108`). *(Depende de `T-106`)*.
8. **`T-108`** — Implementar comando `fs_rename_item` con protección contra colisiones y traversal (`REQ-109`). *(Depende de `T-107`)*.
9. **`T-109`** — Implementar comando `fs_trash_item` con papelera real y preservación ante fallo (`REQ-110`). *(Depende de `T-107`)*.
10. **`T-110`** — Implementar `WorkspaceWatcher` (`notify-debouncer-full`) y evento tipado `fs://workspace-delta` (`REQ-107`). *(Depende de `T-107`)*.
11. **`T-111`** — Implementar `sheet_read_preview`, extensión retrocompatible `last_workspace_path`/`recent_workspaces` en `SettingsStore`, `clioBridge.ts` y `workspaceStore.ts` (`REQ-112`). *(Depende de `T-108`, `T-109`, `T-110`)*.
12. **`T-112`** — Conectar `LibrarySidebar`, `SheetListPane`, `EditorStage`, `InspectorDrawer`, `TitleBar` y `CommandPalette` al espacio de trabajo real y validar pruebas de componentes + E2E (`REQ-101`, `REQ-112`). *(Depende de `T-111`)*.

### 6.2 Retiro Autorizado de `neo/` al Cerrar Fase 7 (Fase 8 — Lote 1)
Al cerrar `docs/reports/iteration-1.md` sin ❌, se eliminará exactamente el **Lote 1** de `docs/neo-retirement.md` (`[repo: docs/neo-retirement.md:60-66]`):
- `neo/scripts/icloud.test.js`, `neo/scripts/power-loss.test.js`, `neo/scripts/library-folder.test.js`, `neo/scripts/library-move.test.js`.

---

## 7. Riesgos y Decisiones Abiertas

| ID | Riesgo / Decisión | Mitigación | Responsable humano | Plazo |
| :--- | :--- | :--- | :--- | :--- |
| `R-101` | En Windows, los test automatizados que llaman a `trash::delete` real pueden llenar la Papelera de reciclaje del usuario o fallar en entornos CI sin escritorio. | Usar rasgo `TrashProvider` con implementación productiva `SystemTrashProvider` (`trash::delete`) + prueba directa sobre archivo temporal descartable y proveedor simulado para el caso de fallo (`REQ-110`). | Arquitecto | Durante `T-109` |
| `R-102` | `notify` en Windows puede disparar eventos de renombrado en dos pasos (`Remove` + `Create`) cuando el Explorador renombra una carpeta. | Ante cualquier lote debounced (`250 ms`) que afecte una carpeta o renombrado, reescanear la rama afectada de forma incremental (`< 5 ms` en memoria) y emitir el `WorkspaceSnapshot` consistente. | Arquitecto | Durante `T-110` |
| `D-101` | Confirmar alta de variante `AlreadyExists` (`IO_ALREADY_EXISTS`) en `docs/error-taxonomy.md` para colisiones de nombre en crear/renombrar (`REQ-108`, `REQ-109`). | Necesaria para avisar claramente sin sobrescribir archivos existentes del usuario. | Humano | Aprobación Fase 4 |

---

## 8. Matriz de Trazabilidad Obligatoria

| Requisito (`spec.md`) | Criterio (`AC-*`) | Sección del Plan | Prueba RED nombrada | Tareas previstas |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-101` | `AC-101` | §2.1, §3.1, §4.2 | `workspace_open_scans_nested_tree_without_modifying_any_file` | `T-106`, `T-115` |
| `REQ-102` | `AC-102` | §0, §2.1, §4.2 | `workspace_open_indexes_200_nested_markdown_files_under_300ms` | `T-107` |
| `REQ-103` | `AC-103` | §2.1, §3.2 | `markdown_parser_extracts_title_excerpt_words_and_yaml_non_invasively` | `T-102` |
| `REQ-104` | `AC-104` | §2.1, §3.3 | `markdown_parser_handles_malformed_yaml_without_corrupting_file` | `T-103` |
| `REQ-105` | `AC-105` | §2.1, §4.3 | `ignore_rules_excludes_hidden_system_and_sync_temp_artifacts` | `T-101` |
| `REQ-106` | `AC-106` | §1.3, §2.1, §3.3 | `cloud_guard_marks_placeholder_without_blocking_scan` | `T-105` |
| `REQ-107` | `AC-107` | §2.1, §3.1, §4.3 | `workspace_watcher_detects_external_create_modify_rename_delete_under_500ms` | `T-112` |
| `REQ-108` | `AC-108` | §2.1, §3.1, §4.3 | `fs_create_folder_validates_path_and_registers_fingerprint` / `fs_create_sheet_writes_atomically_validates_path_and_suppresses_echo` | `T-108`, `T-109` |
| `REQ-109` | `AC-109` | §2.1, §3.1, §3.3 | `fs_rename_item_renames_safely_and_rejects_collisions_or_traversal` | `T-110` |
| `REQ-110` | `AC-110` | §2.1, §3.1, §3.3 | `fs_trash_item_moves_to_trash_and_preserves_file_on_trash_failure` | `T-111` |
| `REQ-111` | `AC-111` | §2.1, §4.2 | `order_resolver_respects_order_json_and_uses_natural_sort_without_creating_files` | `T-104` |
| `REQ-112` | `AC-112` | §1.1, §2.2, §4.2 | `sheet_read_preview_returns_clean_body_and_detects_cloud_placeholder` / `workspace_ui_loads_tree_renders_sheet_preview_and_reopens_last_folder` | `T-113`, `T-114` |

---

## 9. Checklist de Salida de Fase 4

- [x] Los 12 requisitos (`REQ-101` a `REQ-112`) están cubiertos en arquitectura, contratos, pruebas y matriz de trazabilidad.
- [x] Todas las rutas de archivo y APIs llevan ancla `[repo]`, `[spec]` o `[contrato]`.
- [x] Cero código de implementación incluido en este plan.
- [x] Decisiones abiertas (`D-101`) y riesgos (`R-101`, `R-102`) documentados con mitigación.
- [x] Matriz de trazabilidad completa presente en §8.
