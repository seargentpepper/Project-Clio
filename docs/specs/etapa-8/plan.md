# Plan Técnico — Etapa 8: Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal

> **Estado:** ✅ Completada (Iteración 8 — Implementada y verificada en [iteration-8.md](../../reports/iteration-8.md)).
> **Regla anti-alucinación (Fase 4.3):** Toda ruta, símbolo y tipo lleva ancla `[repo: ...]`, `[spec: ...]` o `[contrato: ...]`. **Cero código de implementación** en este documento.

---

## 0. Restricciones Globales

- **Privacidad y arranque siempre limpio (`[spec: REQ-804]`):** Por decisión explícita de Fase 3 (`[spec: §5]`), la aplicación arranca limpia sin montar ni explorar automáticamente ningún directorio en disco (`0` lecturas ni vigilancia de carpetas al iniciar); las carpetas recientes permanecen disponibles en la Estantería para incorporarlas en un clic.
- **Durabilidad atómica y conservación de YAML (`docs/constitution.md §1.3, §2.1, §2.4`, `[spec: REQ-806]`):** Soltar un directorio jamás descarta ediciones en memoria; primero se ejecuta *flush* atómico de editores sucios pertenecientes a esa raíz y, si cualquier guardado falla, el desmontaje se cancela alertando al usuario. En disco se escriben únicamente rutas relativas limpias, sin prefijos de sesión en cabeceras YAML, `.order.json`, `.clio/notes/`, `.clio/snapshots/` ni `.clio/darlings.json`.
- **Aislamiento Frontend / Backend y Seguridad IPC (`docs/constitution.md §3.1, §4.1–§4.2`, `stacks/tauri.md §1–§3`):** Cero llamadas `invoke()` fuera de `clioBridge`, cero `unwrap()`/`expect()`/`panic!()` en `src-tauri/src/commands/*.rs`, todo I/O y vigilancia ejecutados dentro de `tokio::task::spawn_blocking`, y sincronización atómica entre `docs/contracts/ipc.md`, `lib.rs`, `build.rs`, `src-tauri/capabilities/default.json` y `src/ipc/bindings.ts` al registrar comandos nuevos.
- **Regla estricta de pruebas Rust (`AGENTS.md §4`):** Toda ejecución de tests Rust usa **exactamente** `cargo test --manifest-path src-tauri/Cargo.toml` (sin `--lib`, `--workspace` ni filtros).
- **Decisiones cerradas de Fase 3 (`[spec: §5]`):** (1) Arranque siempre limpio por privacidad con elección explícita de directorios en Estantería; (2) Opción A: vista global **«Todas las hojas»** unificada entre todos los directorios montados en paralelo mostrando insignia de directorio raíz y subcarpeta de origen.

---

## 1. Contexto y Anclaje

Este plan implementa íntegramente [`docs/specs/etapa-8/spec.md`](spec.md) (`REQ-801` a `REQ-808`) resolviendo las brechas `GAP-09` y `GAP-10` documentadas en [`docs/contracts/audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md):

- **Ubicación izquierda y guía explicativa en Estantería:** `[spec: REQ-801]`, `[spec: REQ-802]`, `[spec: REQ-807]` → `[repo: src/components/shell/TitleBar.tsx:103-180,214-223]`, `[repo: src/components/bookshelf/BookshelfOverlay.tsx:14-200]`, `[repo: src/components/shell/LibrarySidebar.tsx:321-368]`, `[repo: src/components/shell/EditorStage.tsx:44-78]`.
- **Arranque limpio e historial no destructivo:** `[spec: REQ-804]`, `[spec: REQ-807]` → `[repo: src/store/appStore.ts:142-173,440-445]`, `[repo: src-tauri/src/models/settings.rs:136-210]`, `[repo: src-tauri/src/services/settings_store.rs:97-155]`.
- **Arquitectura multi-raíz, aislamiento por raíz y watchers por raíz:** `[spec: REQ-803]`, `[spec: REQ-805]`, `[spec: REQ-806]`, `[spec: REQ-808]` → `[repo: src-tauri/src/models/workspace.rs:80-125]`, `[repo: src-tauri/src/services/workspace_service.rs:74-260]`, `[repo: src-tauri/src/services/workspace_watcher.rs:31-140]`, `[repo: src-tauri/src/services/path_guard.rs:10-65]`, `[repo: src-tauri/src/services/export/mod.rs:36-85,235-250]`, `[repo: src-tauri/src/commands/backup.rs:10-56]`.
- **Sesión multi-directorio en Frontend, flush previo y «Todas las hojas»:** `[spec: REQ-803]`, `[spec: REQ-805]`, `[spec: REQ-806]`, `[spec: REQ-808]` → `[repo: src/store/workspaceStore.ts:16-170,265-420]`, `[repo: src/store/editorStore.ts:86-151]`, `[repo: src/store/inspectorStore.ts:73-120]`, `[repo: src/components/shell/AppShell.tsx:51-116]`, `[repo: src/components/shell/SheetListPane.tsx:184-305,585-735]`, `[repo: src/components/corkboard/CorkboardView.tsx:135-305]`.

---

## 2. Arquitectura y Componentes

| Área | Piezas reutilizadas / extendidas (`[repo]`) | Responsabilidad en Etapa 8 |
| :--- | :--- | :--- |
| **Acceso izquierdo a Estantería** | `[repo: src/components/shell/TitleBar.tsx:103-180,214-223]`, `[repo: src/components/shell/LibrarySidebar.tsx:321-368]`, `[repo: src/components/shell/EditorStage.tsx:44-78]` | Trasladar `titlebar-bookshelf-btn` al bloque izquierdo de controles en `TitleBar` (eliminando su botón en el extremo derecho); ofrecer acceso directo a Estantería y «Añadir carpeta a esta sesión…» en la cabecera izquierda de `LibrarySidebar` y en el estado vacío inicial de `EditorStage` (`[spec: REQ-801]`, `[spec: REQ-803]`). |
| **Estantería clara y gestionable** | `[repo: src/components/bookshelf/BookshelfOverlay.tsx:14-200]`, `[repo: src/i18n/index.ts:14-105]` | Añadir subtítulo explicativo del propósito de la Estantería; separar sección **En esta sesión** frente a **Recientes**; ofrecer acciones explícitas por tarjeta (**Añadir a esta sesión**, **Abrir en solitario**, **Soltar de la sesión**, **Quitar del historial**) con textos claros localizados `en`/`es` (`[spec: REQ-802]`, `[spec: REQ-807]`). |
| **Arranque limpio e historial** | `[repo: src/store/appStore.ts:142-173,440-445]`, `[repo: src-tauri/src/models/settings.rs:190-210]`, `[repo: src-tauri/src/services/settings_store.rs:97-155]` | Eliminar la llamada automática a `restoreLastWorkspace` durante `hydrateFromBootstrap` para arrancar siempre limpio sin leer carpetas al abrir; añadir parche explícito `recent_workspaces` en `SettingsPatch` y acción `removeRecentWorkspace` en `appStore` sin borrar disco (`[spec: REQ-804]`, `[spec: REQ-807]`). |
| **Motor multi-raíz y rutas calificadas** | `[repo: src-tauri/src/models/workspace.rs:80-125]`, `[repo: src-tauri/src/services/workspace_service.rs:74-260]`, `[repo: src-tauri/src/services/path_guard.rs:10-65]`, `[repo: src-tauri/src/services/export/mod.rs:36-85]` | Evolucionar `WorkspaceService` de una sola raíz (`active_root`) a mapa indexado de raíces montadas (`mounted_roots`) con identificador estable `root_id`; resolver rutas calificadas `root::<root_id>::<inner_rel>` para aislar archivos homónimos (`inicio.md`) sin romper comandos `v1` ni contaminar disco (`[spec: REQ-803]`, `[spec: REQ-808]`). |
| **Vigilancia por raíz y lifecycle** | `[repo: src-tauri/src/services/workspace_watcher.rs:31-140]`, `[repo: src-tauri/src/commands/workspace.rs:20-65]` | Mantener una instancia `Debouncer` independiente por `root_id` en `WorkspaceWatcher` (`watch_root_with_id`, `unwatch_root`, `stop`), adjuntando `root_id` en `WorkspaceDeltaEvent` para actualizar solo la raíz modificada y detener la escucha al soltarla (`[spec: REQ-805]`). |
| **Frontera IPC y Puente TS** | `[repo: src-tauri/src/commands/workspace.rs]`, `[repo: src-tauri/src/lib.rs:18-75]`, `[repo: src-tauri/build.rs:8-52]`, `[repo: src-tauri/capabilities/default.json]`, `[repo: docs/contracts/ipc.md]`, `[repo: src/bridge/clioBridge.ts]` | Registrar 3 comandos `v1`: `workspace_mount_folder`, `workspace_unmount_folder`, `workspace_list_mounted` con sus permisos en `capabilities/default.json`, generar bindings en `bindings.ts` y reflejar soporte multi-raíz también en el modo navegador de `clioBridge.ts` (`[contrato: docs/contracts/ipc.md §3]`). |
| **Sesión multi-directorio y Vista unificada** | `[repo: src/store/workspaceStore.ts:16-420]`, `[repo: src/components/shell/LibrarySidebar.tsx]`, `[repo: src/components/shell/SheetListPane.tsx]`, `[repo: src/components/corkboard/CorkboardView.tsx]`, `[repo: src/components/shell/AppShell.tsx]` | Mantener lista de raíces montadas en `workspaceStore` y secciones colapsables por raíz en `LibrarySidebar` con botón **Soltar de la sesión** tras *flush* atómico previo; unificar «Todas las hojas» entre raíces mostrando insignia discreta `<Raíz>` / `<Raíz / subcarpeta>` (`[spec: REQ-803]`, `[spec: REQ-805]`, `[spec: REQ-806]`, `[spec: REQ-808]`). |

---

## 3. Interfaces y Contratos

### 3.1 Extensión retrocompatible de `SettingsPatch` (`[contrato: docs/contracts/ipc.md §3]`, `[spec: REQ-807]`)
- **`SettingsPatch` (`[repo: src-tauri/src/models/settings.rs:190-210]`):**
  - Añadir campo opcional `#[serde(default)] pub recent_workspaces: Option<Vec<String>>`.
  - Cuando `SettingsStore::apply_patch` (`[repo: src-tauri/src/services/settings_store.rs:97-155]`) reciba `Some(list)`, normalizar entradas no vacías sin duplicados (límite 10) y limpiar `last_workspace_path` si la ruta fue retirada del historial.
  - **Compatibilidad:** Retrocompatible al 100 % con invocaciones actuales que omiten `recent_workspaces`.

### 3.2 Modelos multi-raíz y protocolo de rutas calificadas (`[spec: REQ-803]`, `[spec: REQ-805]`, `[spec: REQ-808]`)
- **Nuevos DTOs en `[repo: src-tauri/src/models/workspace.rs]`:**
  - `MountStatus` (`snake_case`): `Mounted`, `AlreadyMounted`, `OverlapsExisting`.
  - `MountedWorkspaceSnapshot`: `root_id: String`, `root_path: String`, `root_name: String`, `tree: FolderNode`, `sheets: Vec<SheetSummary>`.
  - `SessionRootsPayload`: `roots: Vec<MountedWorkspaceSnapshot>`, `active_root_id: Option<String>`.
  - `MountedWorkspacePayload`: `root_id: String`, `status: MountStatus`, `conflict_root_name: Option<String>`, `session: SessionRootsPayload`.
  - **Extensión retrocompatible de evento:** añadir `#[serde(default)] pub root_id: Option<String>` a `WorkspaceDeltaEvent` (`[repo: src-tauri/src/models/workspace.rs:120-124]`) para identificar en `workspaceStore` qué raíz recibió un cambio externo.
- **Protocolo de direccionamiento calificado `root::<root_id>::<inner_rel>` (`[repo: src-tauri/src/services/path_guard.rs:18,57]`):**
  - Aprovechando que `:` está explícitamente prohibido en nombres de archivo/carpeta por `validate_single_segment_name` y `normalize_rel_path`, toda ruta interna calificada usa el formato `root::<root_id>::<inner_rel>` (y `root::<root_id>::` para referir la raíz de un directorio montado sin subcarpeta).
  - **Ventaja arquitectónica clave:** los **42** comandos `v1` activos (`sheet_read`, `sheet_save`, `workspace_load_folder`, `sheet_update_meta`, `sheet_notes_get`/`save`, `snapshot_*`, `darlings_*`, `fs_*`, `sort_rule_*`, `filters_*`, `daily_counts_get`, `export_*`, `spell_check_sheet`, `backup_*`) siguen funcionando con su firma `v1` intacta: si el argumento `rel_path` / `folder_rel_path` inicia con `root::`, `WorkspaceService` resuelve la operación exclusivamente contra la instancia `MountedRootState` de `<root_id>` usando `<inner_rel>` en disco; si carece de prefijo, resuelve contra `active_root_id` para retrocompatibilidad completa.
  - **Restricciones del protocolo:** ningún archivo `.md`, `.order.json` ni carpeta `.clio/` en disco almacena jamás el prefijo `root::<root_id>::`. En `fs_move_item` (`move_sheet`), cualquier intento de mover entre dos `root_id` distintos se rechaza explícitamente con `AppError::InvalidPath`. Al devolver snapshots o resultados (`SheetSummary.rel_path`, `FolderNode.rel_path`, `created_rel_path`, `new_rel_path`), cuando la sesión contiene raíces calificadas o llamadas multi-raíz, las respuestas conservan el direccionamiento inequívoco para cada raíz.

### 3.3 Tres nuevos comandos IPC `v1` (`[contrato: docs/contracts/ipc.md §3]`)
- **`workspace_mount_folder(root_path: String) -> Result<MountedWorkspacePayload, AppError>` (`v1`):**
  - Ejecución en `tokio::task::spawn_blocking`. Valida existencia/directorio y detecta duplicado exacto o solapamiento ancestro/descendiente; si es nuevo, realiza escaneo ligero inicial (`open` perezoso solo raíz, sin leer subcarpetas), registra `MountedRootState` en `WorkspaceService`, arranca vigilancia filtrada para ese `root_id` en `WorkspaceWatcher`, actualiza `recent_workspaces` en `SettingsStore` y emite `MountedWorkspacePayload`.
  - Capability: `allow-workspace-mount-folder`.
- **`workspace_unmount_folder(root_id: String) -> Result<SessionRootsPayload, AppError>` (`v1`):**
  - Ejecución en `tokio::task::spawn_blocking`. Detiene el watcher de `root_id` en `WorkspaceWatcher`, libera su índice y hojas cargadas en RAM dentro de `WorkspaceService`, reasigna `active_root_id` a otra raíz si existen restantes (`None` si queda vacía) y retorna `SessionRootsPayload`. Jamás modifica archivos en disco.
  - Capability: `allow-workspace-unmount-folder`.
- **`workspace_list_mounted() -> Result<SessionRootsPayload, AppError>` (`v1`):**
  - Ejecución en `tokio::task::spawn_blocking`. Devuelve la fotografía actual de raíces montadas en memoria (`SessionRootsPayload`).
  - Capability: `allow-workspace-list-mounted`.
- **Sincronización obligatoria:** los 3 comandos se añaden simultáneamente a `[repo: src-tauri/src/commands/workspace.rs]`, `[repo: src-tauri/src/lib.rs]`, `[repo: src-tauri/build.rs]`, `[repo: src-tauri/capabilities/default.json]`, `[repo: docs/contracts/ipc.md]` (elevando la Sección 2 de `42` a `45` comandos `v1` activos), `[repo: src/ipc/bindings.ts]` y `[repo: src/bridge/clioBridge.ts]`.

---

## 4. Modelo de Datos y Flujo de Estado

1. **Inicio de sesión siempre limpio por privacidad (`[spec: REQ-804]`, `[repo: src/store/appStore.ts:142-173]`):**
   - `hydrateFromBootstrap` hidrata idioma, tema, layout y `recentWorkspaces` sin llamar `restoreLastWorkspace`. Al arrancar, `workspaceStore.mountedRoots` comienza vacío (`[]`), mostrando en `EditorStage` (`[repo: src/components/shell/EditorStage.tsx:44-78]`) el acceso tanto a **«Añadir carpeta…»** como a **«Abrir Estantería»** para escoger qué directorios recientes o nuevos montar en la sesión.
2. **Montaje simultáneo y detección de solapamientos (`[spec: REQ-803]`):**
   - Al elegir un directorio desde barra lateral o Estantería («Añadir a esta sesión»), `workspaceStore.mountFolder(rootPath)` invoca `clioBridge.mountFolder(rootPath)`.
   - Rust canonicaliza la ruta y la compara contra cada raíz montada: si coincide exactamente (`AlreadyMounted`) o una es ancestro/subcarpeta de la otra (`OverlapsExisting`), no crea raíz ni watcher duplicado; devuelve el `root_id` existente y el nombre de conflicto para que UI enfoque esa raíz y muestre un aviso discreto (`toast.info`).
   - El flujo existente `openWorkspace(rootPath)` («Abrir en solitario») desmonta suavemente las raíces anteriores previo *flush* seguro y monta la elegida como única raíz en la sesión (`BookshelfAndZoom.test.tsx` y flujo en solitario mantienen compatibilidad).
3. **Vigilancia independiente e índice aislado (`[spec: REQ-803]`, `[spec: REQ-805]`):**
   - Cada `MountedRootState` en `WorkspaceService` encapsula su propio `canon_root`, `sheets_index`, `loaded_folders`, `fingerprints` e instancias de árbol perezoso (`scan_root_light` de Etapa 7).
   - `WorkspaceWatcher` mantiene un mapa protegido por `Mutex<HashMap<String, Debouncer<...>>>` indexado por `root_id`, conservando la misma regla de filtrado previo de binarios/multimedia (`is_watched_project_path`). Al producirse cambio en `root_id`, solo refresca ese `root_id` y emite `WorkspaceDeltaEvent` con `root_id: Some(id)`.
4. **Protocolo de *flush* seguro previo a soltar («Soltar de la sesión») (`[spec: REQ-805]`, `[spec: REQ-806]`):**
   - Al pulsar **Soltar de la sesión** sobre `root_id` (desde la cabecera de su sección en `LibrarySidebar` o su tarjeta en `BookshelfOverlay`):
     - `workspaceStore.unmountFolder(rootId)` identifica la raíz objetivo, inspecciona si el editor principal (`editorStore`), secundario (`workbenchViewStore`) o hojas sucias en *Glue* (`glueStore`) pertenecen a esa raíz (`relPath` dentro de `root_id`), y ejecuta el guardado atómico (`flushActiveSheet`, `flushSecondarySheet`, `flushSelective`).
     - Si cualquiera de esos guardados devuelve `false` o error (`[spec: REQ-806]`), se aborta la liberación mostrando aviso de error y preservando 100 % el borrador en pantalla.
     - Si el *flush* tiene éxito (todos los cambios y cabeceras YAML ya están escritos en disco), invoca `clioBridge.unmountFolder(rootId)` que detiene el watcher y libera memoria en Rust; después limpia `editorStore`/`selectedSheetRelPath` únicamente si la hoja activa pertenecía a la raíz soltada (enfocando otra hoja disponible de las raíces restantes si la hay).
5. **Gestión no destructiva de Estantería (`[spec: REQ-801]`, `[spec: REQ-802]`, `[spec: REQ-807]`):**
   - `TitleBar` ubica `titlebar-bookshelf-btn` en el bloque izquierdo junto a `toggle-library-btn` / `toggle-sheetlist-btn` / `toggle-concentration-btn` (removiéndolo del bloque derecho). `LibrarySidebar` incluye botón compacto **Estantería** en cabecera y acción **«Añadir carpeta a esta sesión…»**.
   - `BookshelfOverlay` separa visualmente el bloque **En esta sesión** (`mountedRoots`, mostrando *«Soltar de la sesión»*) y **Recientes** (carpetas guardadas no montadas, con botones explícitos **«Añadir a esta sesión»**, **«Abrir en solitario»** y **«Quitar del historial»**). Quitar una entrada montada informa claramente que debe soltarse primero sin borrar nada del disco.
6. **Vista «Todas las hojas» unificada entre raíces montadas (`[spec: REQ-808]`):**
   - En sesión multi-directorio (`mountedRoots.length > 0`), **Todas las hojas** reúne las hojas cargadas de todas las raíces montadas (`snapshot.sheets` unificado).
   - `getOriginLabelForUnifiedSheet` calcula `<Raíz>` (si la hoja está en la raíz del directorio montado) o `<Raíz / subcarpeta>` cuando están activos varios directorios montados o «Todas las hojas», renderizándolo en las insignias `sheet-origin-badge-*` (`SheetListPane`) y `corkboard-origin-badge-*` (`CorkboardView`).

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED)

| `REQ-*` | Prueba nombrada | Tipo | Fallo RED esperado antes de implementar |
| :--- | :--- | :--- | :--- |
| `REQ-801` | `titlebar_and_sidebar_place_bookshelf_on_left_and_keep_accessible_when_collapsed` (`src/__tests__/BookshelfAndZoom.test.tsx`) | `unit` (Vitest) | `titlebar-bookshelf-btn` reside dentro del bloque derecho de `TitleBar`, no en el grupo izquierdo junto a controles de panel, ni existe botón izquierdo en `LibrarySidebar`. |
| `REQ-802` | `bookshelf_renders_explanatory_copy_session_vs_recent_groups_and_localized_actions` (`src/__tests__/BookshelfAndZoom.test.tsx`) | `unit` (Vitest) | `BookshelfOverlay` carece de subtítulo explicativo, no separa **En esta sesión** vs **Recientes** ni renderiza **Añadir a esta sesión** / **Abrir en solitario**. |
| `REQ-803` | `workspace_service_mounts_multiple_roots_in_parallel_and_rejects_overlap` (`src-tauri/src/services/workspace_service.rs`) | `integration` (Rust) | `workspace_mount_folder` no existe y `WorkspaceService` sobreescribe `active_root` al abrir un segundo directorio. |
| `REQ-803` | `ui_mounts_two_directories_simultaneously_in_left_sidebar` (`src/__tests__/multiRootSession.test.tsx`) | `integration` (Vitest) | `LibrarySidebar` y `workspaceStore` solo admiten un único `snapshot` reemplazando el anterior. |
| `REQ-804` | `app_bootstrap_starts_clean_without_auto_mounting_last_workspace` (`src/__tests__/multiRootSession.test.tsx`) | `unit` (Vitest) | `hydrateFromBootstrap` invoca `restoreLastWorkspace(settings.last_workspace_path)` automáticamente al arrancar. |
| `REQ-805` | `workspace_unmount_stops_only_target_watcher_and_keeps_siblings_active` (`src-tauri/src/services/workspace_service.rs` + `workspace_watcher.rs`) | `integration` (Rust) | `WorkspaceWatcher` soporta solo 1 `Debouncer` activo; no existe `unmount_folder` ni `unwatch_root`. |
| `REQ-806` | `unmount_flushes_pending_edits_and_aborts_if_save_fails_preserving_yaml_on_disk` (`src/__tests__/multiRootSession.test.tsx`) | `unit` (Vitest) | No existe flujo `unmountFolder` con *flush* previo ni cancelación ante fallo de guardado. |
| `REQ-807` | `bookshelf_removes_recent_entry_without_deleting_files_and_persists_across_reload` (`src-tauri/src/services/settings_store.rs` + `BookshelfAndZoom.test.tsx`) | `unit` + `Rust` | `SettingsPatch` no admite actualización de `recent_workspaces` y `BookshelfOverlay` no tiene botón **Quitar del historial**. |
| `REQ-808` | `unified_all_sheets_view_isolates_homonymous_files_and_shows_root_origin_badges` (`src-tauri/src/services/workspace_service.rs` + `src/__tests__/multiRootSession.test.tsx`) | `integration` (Rust + Vitest) | Archivos homónimos (`inicio.md`) en dos directorios distintos colisionan o sobreescriben al intentar leerse/guardarse simultáneamente. |

---

## 6. Secuenciación y Dependencias

Grafo acíclico de construcción (`T-801` a `T-809`):

1. **Pista A — Privacidad, Ubicación Izquierda e Historial (`T-801` → `T-803`):**
   - `T-801`: Arranque limpio en `appStore` + soporte de `recent_workspaces` en `SettingsPatch` / `settings_store.rs` + `removeRecentWorkspace`.
   - `T-802`: Acceso a Estantería en lado izquierdo (`TitleBar`, `LibrarySidebar`, `EditorStage`).
   - `T-803` *(depende de `T-801`, `T-802`)*: Redacción explicativa y gestión no destructiva en `BookshelfOverlay` (subtítulo, secciones **En esta sesión** / **Recientes**, quitar del historial).
2. **Pista B — Backend Multi-Raíz, Direccionamiento Calificado y Vigilancia por Raíz (`T-804` → `T-805`):**
   - `T-804`: Refactor de `WorkspaceService` y `path_guard` hacia múltiples `MountedRootState` + protocolo `root::<root_id>::<inner_rel>` con retrocompatibilidad 100 % en comandos `v1` y aislamiento de homónimos.
   - `T-805` *(depende de `T-804`)*: `WorkspaceWatcher` multi-raíz (`HashMap<root_id, Debouncer>`) + 3 nuevos comandos IPC `v1` (`workspace_mount_folder`, `workspace_unmount_folder`, `workspace_list_mounted`), capabilities, `docs/contracts/ipc.md`, `bindings.ts` y `clioBridge.ts`.
3. **Pista C — Sesión Multi-Directorio Frontend y Vista Unificada (`T-806` → `T-808`):**
   - `T-806` *(depende de `T-801`, `T-805`)*: `workspaceStore` multi-raíz (`mountedRoots`, `mountFolder`, `unmountFolder` con *flush* obligatorio y cancelación ante fallo, detección de solapamiento, adaptación de `applyDelta`, `editorStore` e `inspectorStore`).
   - `T-807` *(depende de `T-802`, `T-803`, `T-806`)*: Árbol izquierdo multi-raíz en `LibrarySidebar` + botones «Añadir carpeta a esta sesión…» / «Soltar de la sesión» y conexión completa con tarjetas de `BookshelfOverlay`.
   - `T-808` *(depende de `T-806`, `T-807`)*: Vista unificada «Todas las hojas» en `SheetListPane` y `CorkboardView` con insignias `<Raíz>` / `<Raíz / subcarpeta>`, soporte en `CommandPalette` / `AppShell` D&D y aislamiento de archivos homónimos.
4. **Cierre Etapa 8:** `T-809` (depende de `T-801`..`T-808`) — Gate Fase 7 + Cierre Fase 8 (`iteration-8.md`, `DEBT-012` pagada en `debt-register.md`, `CHANGELOG.md`).

---

## 7. Riesgos y Decisiones Abiertas

| Riesgo / Decisión | Impacto | Responsable humano | Plazo / Mitigación |
| :--- | :--- | :--- | :--- |
| Reutilización de comandos `v1` mediante prefijo `root::<root_id>::<inner_rel>` frente a duplicar los 42 comandos existentes con un nuevo parámetro `root_id`. | Alto — evita romper firmas `v1` ni multiplicar superficie IPC innecesariamente; riesgo bajo porque `:` está prohibido en `path_guard.rs`. | Arquitecto / Dev (`[contrato: docs/contracts/ipc.md §1]`) | Verificado en `T-804` por tests de aislamiento con nombres idénticos y regresión de los 49 tests Rust actuales. |
| Test legado de Etapa 1 `recovers silently to Open Folder state when last_workspace_path no longer exists` (`[repo: src/__tests__/workspace-ui.test.tsx:128-145]`). | Bajo — ese test invoca directamente `useWorkspaceStore.getState().restoreLastWorkspace(...)`; conservar la acción explícita bajo demanda (solo no llamarla en `hydrateFromBootstrap`) mantiene la prueba en verde mientras cumple `REQ-804`. | Agente / Dev | Cubierto en `T-801`. |
| Operaciones que reciben `root_id` por defecto en sesión multi-raíz (`backup_*`, `import_neo_library`, `export_render_preview` mezclando hojas de varias raíces). | Medio — un grupo exportado desde «Todas las hojas» puede contener rutas de 2 raíces; `assemble_manuscript` debe resolver cada ruta en su raíz correspondiente y usar la raíz activa o primera hoja para `.bib`, mientras respaldos usan la raíz enfocada/seleccionada. | Agente / Dev | Especificado en `T-804` y verificado en `T-808`. |
| Compatibilidad del modo demo navegador en `[repo: src/bridge/clioBridge.ts:220-550]` con múltiples raíces montadas. | Bajo — mantiene `npm test` aislado del runtime nativo y permite probar flujos multi-raíz sin Tauri. | Agente / Dev | Cubierto en `T-805`. |

---

## 8. Matriz de Trazabilidad Obligatoria

| `REQ-*` | `AC-*` | Sección del Plan | Test RED previsto | Tarea `T-NNN` |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-801` | `AC-801` | §2, §4 | `titlebar_and_sidebar_place_bookshelf_on_left_and_keep_accessible_when_collapsed` | `T-802` |
| `REQ-802` | `AC-802` | §2, §4 | `bookshelf_renders_explanatory_copy_session_vs_recent_groups_and_localized_actions` | `T-803` |
| `REQ-803` | `AC-803` | §3.2, §3.3, §4 | `workspace_service_mounts_multiple_roots_in_parallel_and_rejects_overlap` / `ui_mounts_two_directories_simultaneously_in_left_sidebar` | `T-804`, `T-805`, `T-806`, `T-807` |
| `REQ-804` | `AC-804` | §0, §4 | `app_bootstrap_starts_clean_without_auto_mounting_last_workspace` | `T-801` |
| `REQ-805` | `AC-805` | §3.3, §4 | `workspace_unmount_stops_only_target_watcher_and_keeps_siblings_active` | `T-805`, `T-806`, `T-807` |
| `REQ-806` | `AC-806` | §0, §4 | `unmount_flushes_pending_edits_and_aborts_if_save_fails_preserving_yaml_on_disk` | `T-806` |
| `REQ-807` | `AC-807` | §3.1, §4 | `bookshelf_removes_recent_entry_without_deleting_files_and_persists_across_reload` | `T-801`, `T-803` |
| `REQ-808` | `AC-808` | §3.2, §4 | `unified_all_sheets_view_isolates_homonymous_files_and_shows_root_origin_badges` | `T-804`, `T-808` |

---

## 9. Checklist de Salida de Fase 4

- [x] 100 % de `REQ-*` mapeados en el plan y en la matriz de trazabilidad.
- [x] 100 % de rutas y APIs ancladas (`[repo]`, `[spec]` o `[contrato]`).
- [x] Cero código de implementación en el plan.
- [x] Decisiones abiertas con responsable y plazo.
