# Desglose de Tareas — Etapa 1: Carpetas Reales Markdown, Metadatos No Invasivos y Vigilancia en Tiempo Real

> **Cumplimiento SDD (Fase 5):** Cada tarea es una unidad verificable en aislamiento con **1 único criterio de aceptación citado textualmente desde `docs/specs/etapa-1/spec.md`**, **1 mecanismo de verificación nombrado**, `<= 3` aserciones independientes y **a lo sumo 1 contrato IPC modificado por tarea**.

---

## T-101 — Crates base de Etapa 1, reglas de exclusión de sincronizadores (`ignore_rules`) y validación `path_guard`
- **Requirement anchors:** `REQ-105`
- **Slice type:** `vertical` — *Justificación:* Incorpora las dependencias Rust de Etapa 1 y entrega el filtro determinista de carpetas ocultas, sistema y temporales de OneDrive/Google Drive/Syncthing más el guardia de rutas contra traversal.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib ignore_rules_excludes_hidden_system_and_sync_temp_artifacts` (3 aserciones: excluye `.git`/`.clio`/`node_modules`/`.stfolder`/`.stignore`, excluye `.DS_Store`/`desktop.ini`/`*.tmp`/`*.bak`/`*.syncthing.*.tmp`/`.tmp.drivedownload`, acepta `.md` y `.markdown` válidos).
- **Dependencies:** Ninguna.
- **Acceptance criteria (textual de `spec.md` — `AC-105`):**
  > "Filtrado automatizado verificado para cada uno de los patrones ocultos, de sistema y de sincronización mencionados, tanto en escaneo inicial como en vigilancia en vivo."
- **Files affected:**
  - `clio/src-tauri/Cargo.toml` (`[repo: clio/src-tauri/Cargo.toml:1]`)
  - `clio/src-tauri/src/services/mod.rs` (`[repo: clio/src-tauri/src/services/mod.rs:1]`)
  - `clio/src-tauri/src/services/ignore_rules.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/path_guard.rs` (`[contrato: §2.1]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-102 — Modelos `workspace.rs` y analizador no invasivo `markdown_parser.rs` (YAML, título, extracto y palabras)
- **Requirement anchors:** `REQ-103`
- **Slice type:** `vertical` — *Justificación:* Entrega la lectura no invasiva de `.md` con y sin cabecera YAML extrayendo título `#`, extracto plano `<= 160` chars, conteo de palabras `unicode-segmentation` y metadatos.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib markdown_parser_extracts_title_excerpt_words_and_yaml_non_invasively` (3 aserciones: `.md` con YAML extrae `goal`/`keywords`/título/palabras; `.md` plano sin YAML deriva título `#` y extracto limpio `<= 160`; `.md` vacío devuelve `0` palabras sin modificar disco).
- **Dependencies:** `T-101`
- **Acceptance criteria (textual de `spec.md` — `AC-103`):**
  > "Extracción verificada sobre archivos con YAML válido, archivos Markdown sin YAML y archivos vacíos, manteniendo intactos los bytes originales en disco."
- **Files affected:**
  - `clio/src-tauri/src/models/mod.rs` (`[repo: clio/src-tauri/src/models/mod.rs:1]`)
  - `clio/src-tauri/src/models/workspace.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/mod.rs` (`[repo: clio/src-tauri/src/services/mod.rs:1]`)
  - `clio/src-tauri/src/services/markdown_parser.rs` (`[contrato: §2.1]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-103 — Tolerancia segura a cabecera YAML corrupta (`frontmatter_malformed`) y activación de `MalformedFrontmatter`
- **Requirement anchors:** `REQ-104`
- **Slice type:** `vertical` — *Justificación:* Protege la indexación ante cabeceras YAML rotas preservando los bytes originales del usuario y señalizando `frontmatter_malformed = true`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib markdown_parser_handles_malformed_yaml_without_corrupting_file` (3 aserciones: YAML roto no produce error fatal; cuerpo posterior a `---` queda legible con conteo real; `frontmatter_malformed == true` y bytes en disco idénticos).
- **Dependencies:** `T-102`
- **Acceptance criteria (textual de `spec.md` — `AC-104`):**
  > "Prueba automatizada con YAML roto verificando cero errores fatales de indexación, preservación byte a byte del archivo y presencia del indicador de metadatos dañados."
- **Files affected:**
  - `clio/src-tauri/src/error.rs` (`[repo: clio/src-tauri/src/error.rs:1]`)
  - `clio/src-tauri/src/services/markdown_parser.rs` (`[contrato: §2.1]`)
  - `docs/error-taxonomy.md` (`[repo: docs/error-taxonomy.md:30]` — activa `MalformedFrontmatter`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-104 — Resolutor de orden alfabético natural y `.order.json` sin contaminación (`order_resolver.rs`)
- **Requirement anchors:** `REQ-111`
- **Slice type:** `vertical` — *Justificación:* Garantiza orden natural (`cap-2.md < cap-10.md`) en carpetas limpias sin generar archivos ocultos y respeto estricto de `.order.json` cuando existe.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib order_resolver_respects_order_json_and_uses_natural_sort_without_creating_files` (3 aserciones: carpeta sin `.order.json` ordena `cap-2.md` antes de `cap-10.md`; no se crea ningún `.order.json`; carpeta con `.order.json` prioriza su lista y coloca elementos nuevos al final).
- **Dependencies:** `T-101`
- **Acceptance criteria (textual de `spec.md` — `AC-111`):**
  > "Orden natural verificado en carpetas limpias con `0` archivos auxiliares creados, y respeto estricto del orden definido cuando existe un manifiesto previo."
- **Files affected:**
  - `clio/src-tauri/src/services/mod.rs` (`[repo: clio/src-tauri/src/services/mod.rs:1]`)
  - `clio/src-tauri/src/services/order_resolver.rs` (`[contrato: §2.1]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-105 — Detector seguro de marcadores virtuales en la nube (`cloud_guard.rs`, `0 unsafe`) y activación de `CloudPlaceholder`
- **Requirement anchors:** `REQ-106`
- **Slice type:** `vertical` — *Justificación:* Detecta archivos remotos sin bloques locales en Windows (OneDrive/Google Drive) y Unix (iCloud) usando únicamente APIs seguras `MetadataExt` sin disparar descargas bloqueantes.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib cloud_guard_marks_placeholder_without_blocking_scan` (3 aserciones: archivo marcado por `CloudDetector` retorna `is_cloud_placeholder == true`; no se intenta abrir/leer su contenido durante el escaneo; archivos locales hermanos indexan normalmente).
- **Dependencies:** `T-101`
- **Acceptance criteria (textual de `spec.md` — `AC-106`):**
  > "Prueba automatizada simulando marcador virtual de nube verificando finalización inmediata sin bloqueo y estado explícito de archivo remoto no descargado."
- **Files affected:**
  - `clio/src-tauri/src/error.rs` (`[repo: clio/src-tauri/src/error.rs:1]`)
  - `clio/src-tauri/src/services/mod.rs` (`[repo: clio/src-tauri/src/services/mod.rs:1]`)
  - `clio/src-tauri/src/services/cloud_guard.rs` (`[contrato: §2.1]`)
  - `docs/error-taxonomy.md` (`[repo: docs/error-taxonomy.md:27]` — activa `CloudPlaceholder` y `NotFound`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no` · `unsafe`: `0`.

---

## T-106 — `WorkspaceService::open`, comando IPC `workspace_open` (`v1`), `dialog:allow-open` y `last_workspace_path` retrocompatible
- **Requirement anchors:** `REQ-101`
- **Slice type:** `vertical` — *Justificación:* Abre cualquier directorio del explorador de forma no invasiva, puebla el índice `DashMap`, guarda `last_workspace_path` en `SettingsStore` y expone el comando `workspace_open` con `tauri-specta`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib workspace_open_scans_nested_tree_without_modifying_any_file` (3 aserciones: árbol anidado completo indexado; `0` archivos nuevos creados y mtimes/bytes originales intactos; `bindings.ts` exporta `workspaceOpen`).
- **Dependencies:** `T-103`, `T-104`, `T-105`
- **Acceptance criteria (textual de `spec.md` — `AC-101`):**
  > "Apertura verificada de un directorio real con subcarpetas anidadas, población completa del árbol y `0` escrituras o archivos ocultos nuevos creados sobre la carpeta abierta."
- **Files affected:**
  - `clio/src-tauri/build.rs` (`[repo: clio/src-tauri/build.rs:1]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo: clio/src-tauri/capabilities/default.json:1]`)
  - `clio/src-tauri/src/models/settings.rs` (`[repo: clio/src-tauri/src/models/settings.rs:61]`)
  - `clio/src-tauri/src/services/settings_store.rs` (`[repo: clio/src-tauri/src/services/settings_store.rs:1]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/mod.rs` (`[repo: clio/src-tauri/src/commands/mod.rs:1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — activa `workspace_open`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`workspace_open`) · ¿Requiere `spawn_blocking`? `sí` (escaneo de disco `walkdir`) · ¿Actualiza capability? `sí` (`dialog:allow-open`, `allow-workspace-open`).

---

## T-107 — Benchmark verificable de indexación de 200 archivos `.md` anidados (`< 300 ms`)
- **Requirement anchors:** `REQ-102`
- **Slice type:** `vertical` — *Justificación:* Garantiza objetivamente el presupuesto de rendimiento en memoria (`DashMap`) sobre un árbol sintético real de 40 subcarpetas y 200 archivos Markdown.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib workspace_open_indexes_200_nested_markdown_files_under_300ms` (2 aserciones: se indexan exactamente las 200 hojas; tiempo total estrictamente `< 300 ms`).
- **Dependencies:** `T-106`
- **Acceptance criteria (textual de `spec.md` — `AC-102`):**
  > "Medición automatizada de escaneo e indexación inicial de 200 archivos `.md` anidados estrictamente `< 300 ms`."
- **Files affected:**
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-108 — `WriteFingerprintRegistry`, variante `AlreadyExists` y comando IPC `fs_create_folder` (`v1`)
- **Requirement anchors:** `REQ-108`
- **Slice type:** `vertical` — *Justificación:* Entrega creación validada de subcarpetas dentro del workspace raíz, registro de huella contra eco propio y rechazo de traversal o colisión.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib fs_create_folder_validates_path_and_registers_fingerprint` (3 aserciones: crea carpeta real y aparece en `WorkspaceSnapshot`; rechaza `../escape` y nombre duplicado; registra huella en `WriteFingerprintRegistry`).
- **Dependencies:** `T-106`
- **Acceptance criteria (textual de `spec.md` — `AC-108`):**
  > "Creación atómica de carpeta y archivo `.md`, rechazo de nombres con traversal (`..`, separadores ilegales, bytes nulos) y ausencia de duplicados o recargas espurias por eco propio."
- **Files affected:**
  - `clio/src-tauri/src/error.rs` (`[repo: clio/src-tauri/src/error.rs:1]`)
  - `clio/src-tauri/src/services/write_fingerprints.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/build.rs` (`[repo: clio/src-tauri/build.rs:1]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo: clio/src-tauri/capabilities/default.json:1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — activa `fs_create_folder`)
  - `docs/error-taxonomy.md` (`[repo: docs/error-taxonomy.md:24]` — añade y activa `AlreadyExists` según `D-101`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`fs_create_folder`) · ¿Requiere `spawn_blocking`? `sí` (creación de directorio en disco) · ¿Actualiza capability? `sí` (`allow-fs-create-folder`).

---

## T-109 — Comando IPC `fs_create_sheet` (`v1`) con escritura atómica `NamedTempFile` + huella `sha256`
- **Requirement anchors:** `REQ-108`
- **Slice type:** `vertical` — *Justificación:* Crea nuevas hojas `.md` mediante escritura temporal + `sync_all` + renombrado, registra su `sha256` en `WriteFingerprintRegistry` y suprime ecos duplicados.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib fs_create_sheet_writes_atomically_validates_path_and_suppresses_echo` (3 aserciones: crea `Escena 1.md` atómicamente y la indexa una sola vez; rechaza nombres con `..`/separadores; `is_self_echo` suprime el eco con el `sha256` recién escrito).
- **Dependencies:** `T-108`
- **Acceptance criteria (textual de `spec.md` — `AC-108`):**
  > "Creación atómica de carpeta y archivo `.md`, rechazo de nombres con traversal (`..`, separadores ilegales, bytes nulos) y ausencia de duplicados o recargas espurias por eco propio."
- **Files affected:**
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/build.rs` (`[repo: clio/src-tauri/build.rs:1]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo: clio/src-tauri/capabilities/default.json:1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — activa `fs_create_sheet`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`fs_create_sheet`) · ¿Requiere `spawn_blocking`? `sí` (`NamedTempFile` + `sync_all`) · ¿Actualiza capability? `sí` (`allow-fs-create-sheet`).

---

## T-110 — Comando IPC `fs_rename_item` (`v1`) seguro contra colisiones y *path traversal*
- **Requirement anchors:** `REQ-109`
- **Slice type:** `vertical` — *Justificación:* Renombra hojas o carpetas en disco manteniendo integridad de contenido y rechazando nombres duplicados o escapes fuera de la raíz.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib fs_rename_item_renames_safely_and_rejects_collisions_or_traversal` (3 aserciones: renombra `borrador.md` → `capitulo-1.md` en disco e índice; rechaza colisión con `IO_ALREADY_EXISTS` preservando ambos archivos; rechaza `../fuera.md` con `SECURITY_INVALID_PATH`).
- **Dependencies:** `T-109`
- **Acceptance criteria (textual de `spec.md` — `AC-109`):**
  > "Renombrado válido verificado en disco e interfaz, y rechazo seguro sin pérdida de datos ante colisión de nombre o ruta inválida."
- **Files affected:**
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/build.rs` (`[repo: clio/src-tauri/build.rs:1]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo: clio/src-tauri/capabilities/default.json:1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — activa `fs_rename_item`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`fs_rename_item`) · ¿Requiere `spawn_blocking`? `sí` (`fs::rename` en disco) · ¿Actualiza capability? `sí` (`allow-fs-rename-item`).

---

## T-111 — Comando IPC `fs_trash_item` (`v1`) vía Papelera del SO y preservación en fallo
- **Requirement anchors:** `REQ-110`
- **Slice type:** `vertical` — *Justificación:* Implementa eliminación reversible mediante `trash::delete` detrás de `TrashProvider`, activando `TrashFailed` y preservando intacto el archivo si la papelera falla.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib fs_trash_item_moves_to_trash_and_preserves_file_on_trash_failure` (3 aserciones: delega borrado a `TrashProvider` y actualiza `WorkspaceSnapshot`; ante error del proveedor retorna `IO_TRASH_FAILED`; el archivo sigue intacto en disco).
- **Dependencies:** `T-109`
- **Acceptance criteria (textual de `spec.md` — `AC-110`):**
  > "Eliminación verificada vía papelera del SO (nunca borrado definitivo silencioso) y preservación íntegra en disco + aviso discreto ante fallo simulado de papelera."
- **Files affected:**
  - `clio/src-tauri/src/error.rs` (`[repo: clio/src-tauri/src/error.rs:1]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/build.rs` (`[repo: clio/src-tauri/build.rs:1]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo: clio/src-tauri/capabilities/default.json:1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — activa `fs_trash_item`)
  - `docs/error-taxonomy.md` (`[repo: docs/error-taxonomy.md:29]` — activa `TrashFailed`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`fs_trash_item`) · ¿Requiere `spawn_blocking`? `sí` (`trash::delete` en SO) · ¿Actualiza capability? `sí` (`allow-fs-trash-item`).

---

## T-112 — `WorkspaceWatcher` (`notify-debouncer-full`) y evento tipado `fs://workspace-delta` (`v1`)
- **Requirement anchors:** `REQ-107`
- **Slice type:** `vertical` — *Justificación:* Conecta la vigilancia real del sistema operativo con el índice en memoria, descartando archivos ignorados y *Write Fingerprints* y emitiendo deltas tipados en `< 500 ms` tras debounce.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib workspace_watcher_detects_external_create_modify_rename_delete_under_500ms` (3 aserciones: creación y edición externa en `TempDir` emiten delta actualizado; renombrado y borrado externos actualizan el árbol; archivos `.tmp` / `.syncthing.*.tmp` no disparan delta).
- **Dependencies:** `T-109`
- **Acceptance criteria (textual de `spec.md` — `AC-107`):**
  > "Verificación automatizada de creación, modificación, renombrado y eliminación externos reflejados en la proyección de estado en `< 500 ms` tras estabilización."
- **Files affected:**
  - `clio/src-tauri/src/services/mod.rs` (`[repo: clio/src-tauri/src/services/mod.rs:1]`)
  - `clio/src-tauri/src/services/workspace_watcher.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:31]` — activa evento `fs://workspace-delta`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (evento `fs://workspace-delta`) · ¿Requiere `spawn_blocking`? `sí` (re-escaneo ante eventos del hilo watcher) · ¿Actualiza capability? `no`.

---

## T-113 — Comando IPC `sheet_read_preview` (`v1`) y extensión de `clioBridge.ts` con `@tauri-apps/plugin-dialog`
- **Requirement anchors:** `REQ-112`
- **Slice type:** `vertical` — *Justificación:* Expone lectura segura no invasiva del cuerpo Markdown de cualquier hoja seleccionada (detectando placeholders remotos antes de abrir) y actualiza el puente único `clioBridge.ts`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib sheet_read_preview_returns_clean_body_and_detects_cloud_placeholder` (3 aserciones: retorna cuerpo limpio separado del YAML + metadatos; retorna `SYNC_CLOUD_PLACEHOLDER` sin bloquear ante marcador virtual; rechaza traversal con `SECURITY_INVALID_PATH`).
- **Dependencies:** `T-110`, `T-111`, `T-112`
- **Acceptance criteria (textual de `spec.md` — `AC-112`):**
  > "Visualización fiel del cuerpo Markdown de la hoja seleccionada al hacer clic, reapertura automática de la última carpeta tras reinicio y recuperación limpia sin error bloqueante si la ruta previa desapareció."
- **Files affected:**
  - `clio/package.json` (`[repo: clio/package.json:1]` — añade `@tauri-apps/plugin-dialog`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/workspace.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/build.rs` (`[repo: clio/src-tauri/build.rs:1]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo: clio/src-tauri/capabilities/default.json:1]`)
  - `clio/src-tauri/src/lib.rs` (`[repo: clio/src-tauri/src/lib.rs:1]`)
  - `clio/src/ipc/bindings.ts` (`[repo: clio/src/ipc/bindings.ts:1]`)
  - `clio/src/bridge/clioBridge.ts` (`[repo: clio/src/bridge/clioBridge.ts:1]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — activa `sheet_read_preview`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`sheet_read_preview`) · ¿Requiere `spawn_blocking`? `sí` (lectura de `.md` en disco) · ¿Actualiza capability? `sí` (`allow-sheet-read-preview`).

---

## T-114 — `workspaceStore.ts` e integración viva de `LibrarySidebar`, `SheetListPane`, `EditorStage`, `InspectorDrawer`, `TitleBar` y `CommandPalette`
- **Requirement anchors:** `REQ-112`
- **Slice type:** `vertical` — *Justificación:* Conecta los cuatro paneles y la paleta rápida al estado real del workspace, permitiendo abrir carpeta, navegar árbol recursivo, leer hojas, ejecutar crear/renombrar/papelera y reabrir automáticamente `last_workspace_path` con recuperación limpia si desapareció.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/workspace-ui.test.tsx` (3 aserciones: renderiza árbol de subcarpetas y tarjetas con conteo/extracto; hacer clic en hoja muestra su contenido limpio en `EditorStage` y métricas en `InspectorDrawer`; arranque con `last_workspace_path` inexistente recupera silenciosamente al estado "Abrir carpeta…").
- **Dependencies:** `T-113`
- **Acceptance criteria (textual de `spec.md` — `AC-112`):**
  > "Visualización fiel del cuerpo Markdown de la hoja seleccionada al hacer clic, reapertura automática de la última carpeta tras reinicio y recuperación limpia sin error bloqueante si la ruta previa desapareció."
- **Files affected:**
  - `clio/src/store/workspaceStore.ts` (`[contrato: §2.2]`)
  - `clio/src/store/appStore.ts` (`[repo: clio/src/store/appStore.ts:1]`)
  - `clio/src/components/shell/LibrarySidebar.tsx` (`[repo: clio/src/components/shell/LibrarySidebar.tsx:1]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[repo: clio/src/components/shell/SheetListPane.tsx:1]`)
  - `clio/src/components/shell/EditorStage.tsx` (`[repo: clio/src/components/shell/EditorStage.tsx:1]`)
  - `clio/src/components/shell/InspectorDrawer.tsx` (`[repo: clio/src/components/shell/InspectorDrawer.tsx:1]`)
  - `clio/src/components/shell/TitleBar.tsx` (`[repo: clio/src/components/shell/TitleBar.tsx:1]`)
  - `clio/src/components/shell/AppShell.tsx` (`[repo: clio/src/components/shell/AppShell.tsx:1]`)
  - `clio/src/components/command/CommandPalette.tsx` (`[repo: clio/src/components/command/CommandPalette.tsx:1]`)
  - `clio/src/i18n/index.ts` (`[repo: clio/src/i18n/index.ts:1]`)
  - `clio/src/main.tsx` (`[repo: clio/src/main.tsx:1]`)
  - `clio/src/__tests__/workspace-ui.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume únicamente `clioBridge.ts`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-115 — Validación E2E Playwright del flujo de carpetas reales y hojas de Etapa 1
- **Requirement anchors:** `REQ-101`
- **Slice type:** `vertical` — *Justificación:* Verifica en navegador real sobre el bundle de producción la experiencia completa de Etapa 1 (apertura de carpeta, navegación entre carpetas/hojas, creación de hoja y preservación sin overflow en `1024×640` y `1440×900`).
- **Independently verifiable:** `sí` — *Mecanismo:* `npx --prefix clio playwright test e2e/stage1-workspace.spec.ts` (3 aserciones: estado inicial presenta botón "Abrir carpeta…"; al abrir workspace se pueblan árbol, tarjetas y lectura en `EditorStage`; crear hoja y alternar paneles mantiene `scrollWidth <= clientWidth`).
- **Dependencies:** `T-114`
- **Acceptance criteria (textual de `spec.md` — `AC-101`):**
  > "Apertura verificada de un directorio real con subcarpetas anidadas, población completa del árbol y `0` escrituras o archivos ocultos nuevos creados sobre la carpeta abierta."
- **Files affected:**
  - `clio/e2e/stage1-workspace.spec.ts` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## Checklist de Salida de Fase 5 (Gate previo a Fase 6)

- [x] Cada `REQ-*` (`REQ-101` a `REQ-112`) está cubierto al menos por una tarea con su ancla explícita.
- [x] Ninguna tarea carece de `Requirement anchors`.
- [x] Cada tarea (`T-101` a `T-115`) cita 1 único `AC-*` textualmente desde `spec.md`, declara 1 único mecanismo de verificación y `<= 3` aserciones independientes.
- [x] Ninguna tarea modifica más de un contrato público IPC (`T-106`: `workspace_open`; `T-108`: `fs_create_folder`; `T-109`: `fs_create_sheet`; `T-110`: `fs_rename_item`; `T-111`: `fs_trash_item`; `T-112`: `fs://workspace-delta`; `T-113`: `sheet_read_preview`).
- [x] El grafo de dependencias es estrictamente acíclico.
- [x] Todas las rutas en `Files affected` están ancladas en `[repo]` o `[contrato]` de `docs/specs/etapa-1/plan.md`.
