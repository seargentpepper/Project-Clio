# Plan Técnico — Etapa 7: Estabilización Crítica (Barra Superior, Exportación Real, RAM Segura y Alcance de Carpetas)

> **Estado:** Listo para revisión humana (Fase 4 SDD — previo a iniciar Fase 6 TDD).
> **Regla anti-alucinación (Fase 4.3):** Toda ruta, símbolo y tipo lleva ancla `[repo: ...]`, `[spec: ...]` o `[contrato: ...]`. **Cero código de implementación** en este documento.

---

## 0. Restricciones Globales

- **Fórmula y cero interrupciones (`docs/constitution.md §1.1–§1.2`):** No se añaden modales intrusivos durante la redacción; el aviso de activación de respaldo diario al abrir carpetas nuevas es discreto y no bloqueante (`[spec: REQ-706]`).
- **Persistencia atómica e integridad (`docs/constitution.md §1.3, §2.1, §2.3, §2.4`):** Ningún escaneo ni navegación perezosa modifica archivos `.md`, bytes o `mtime` existentes; los respaldos y `settings.json` se persisten atómicamente vía archivo temporal + `sync_all` + renombrado.
- **Aislamiento Frontend / Backend (`docs/constitution.md §3.1`, `stacks/tauri.md §1, §5`):** Toda lectura/vigilancia/compresión reside en Rust; toda llamada `invoke()` pasa exclusivamente por `clioBridge` consumiendo bindings autogenerados con `tauri-specta`.
- **Concurrencia sin bloqueos y nube segura (`docs/constitution.md §3.2`, `stacks/tauri.md §2`):** Todo comando IPC `async` que realice I/O o compresión corre dentro de `tokio::task::spawn_blocking`; prohibido recorrer ni comprimir archivos de relleno en la nube o binarios multimedia ajenos al manuscrito (`[spec: REQ-705]`).
- **Seguridad IPC y Capabilities (`docs/constitution.md §4.1–§4.2`, `stacks/tauri.md §1, §3`):** Prohibido `unwrap()`/`expect()`/`panic!()` en comandos IPC; todo comando nuevo se declara en `docs/contracts/ipc.md`, `lib.rs`, `build.rs` y `src-tauri/capabilities/default.json` en la misma tarea.
- **Regla estricta de pruebas Rust (`AGENTS.md §4`):** Toda ejecución de tests en Rust usa **exactamente** `cargo test --manifest-path src-tauri/Cargo.toml` (sin `--lib`, `--workspace` ni filtros).
- **Decisiones cerradas de Fase 3 (`[spec: §5]`):** (1) Hojas directas visibles por defecto al seleccionar carpeta + conteo ligero total en árbol + carga de hijos bajo demanda al clicar/expandir; (2) Respaldo diario automático opt-in con aviso discreto no bloqueante en carpetas sin respaldo previo.

---

## 1. Contexto y Anclaje

Este plan implementa íntegramente [`docs/specs/etapa-7/spec.md`](spec.md) (`REQ-701` a `REQ-708`) resolviendo las brechas `GAP-01`, `GAP-02`, `GAP-07` y `GAP-08` corroboradas en [`docs/contracts/audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md):

- **Clic único en barra superior:** `[spec: REQ-701]` → `[repo: src/components/shell/TitleBar.tsx:64-78]`.
- **Deserialización e interfaz de exportación:** `[spec: REQ-702]`, `[spec: REQ-703]` → `[repo: src-tauri/src/models/export.rs:19-46]`, `[repo: src/ipc/bindings.ts:382-396]`, `[repo: src/store/exportStore.ts:195-244,327-335,373-376]`, `[repo: src/components/export/QuickExportPopover.tsx:65-77,260-290,551-571]`.
- **Respaldo en streaming y política opt-in:** `[spec: REQ-705]`, `[spec: REQ-706]` → `[repo: src-tauri/src/services/backup_service.rs:97-226]`, `[repo: src-tauri/src/models/settings.rs:136-202]`, `[repo: src-tauri/src/services/settings_store.rs:97-138]`, `[repo: src/store/workspaceStore.ts:203-308]`.
- **Vigilancia filtrada, carga perezosa y mutación incremental:** `[spec: REQ-704]`, `[spec: REQ-705]`, `[spec: REQ-708]` → `[repo: src-tauri/src/services/workspace_service.rs:121-156,192,264,350,376,633,688,780,961,1017,1165,1230-1377]`, `[repo: src-tauri/src/services/workspace_watcher.rs:52-133]`.
- **Visibilidad directa vs. subcarpetas y transparencia de contadores:** `[spec: REQ-704]`, `[spec: REQ-707]`, `[spec: REQ-708]` → `[repo: src/components/shell/LibrarySidebar.tsx:39-187,285-433]`, `[repo: src/components/shell/SheetListPane.tsx:76-280,416-489]`, `[repo: src/components/corkboard/CorkboardView.tsx:39-225]`, `[repo: src/store/workspaceStore.ts:78-150]`.

---

## 2. Arquitectura y Componentes

| Área | Piezas reutilizadas / extendidas (`[repo]`) | Responsabilidad en Etapa 7 |
| :--- | :--- | :--- |
| **Barra superior** | `[repo: src/components/shell/TitleBar.tsx:64-78]` | Extender `isInteractiveTarget` para reconocer `Element` (cubriendo `SVGElement` de íconos internos) y restringir `startDraggingWindow` / `toggleMaximizeWindow` exclusivamente a áreas libres no interactivas (`[spec: REQ-701]`). |
| **Contratos y UI de Exportación** | `[repo: src-tauri/src/models/export.rs:19-46]`, `[repo: src/store/exportStore.ts:195-244,327-335]`, `[repo: src/components/export/QuickExportPopover.tsx:65-77,260-290,551-571]`, `[repo: src/i18n/index.ts:14-97]` | Alinear `#[serde(rename = "...")]` en `ExportStyleId` y `PaperSize` con `bindings.ts`; normalizar errores planos en `exportStore`; renombrar la pestaña Markdown a «Markdown limpio» con texto explicativo y prioridad visual tras formatos editoriales (`[spec: REQ-702]`, `[spec: REQ-703]`). |
| **Motor de Respaldos `.zip`** | `[repo: src-tauri/src/services/backup_service.rs:23-226]` | Reemplazar el buffer `Cursor<Vec<u8>>` por `ZipWriter` directo sobre `NamedTempFile` (streaming); aplicar allowlist estricta de escritura (`.md`, `.markdown`, `.bib`, `.clio/` excepto `backups`/`snapshots`, e imágenes `.png`/`.jpg`/`.jpeg`/`.webp`/`.svg`/`.gif` hasta `15 MiB`); verificar integridad reabriendo el `.zip` en disco (`[spec: REQ-705]`). |
| **Preferencias y Opt-in de Respaldo** | `[repo: src-tauri/src/models/settings.rs:136-202]`, `[repo: src-tauri/src/services/settings_store.rs:97-138]`, `[repo: src/store/appStore.ts:40-189]`, `[repo: src/store/workspaceStore.ts:228-301]` | Añadir `backup_enabled_workspaces` y `hide_empty_folders` a `UserSettings` / `SettingsPatch`; disparar `backupRunDaily()` solo si el root está autorizado, o emitir toast discreto no bloqueante con acción explícita «Activar respaldo diario» (`[spec: REQ-706]`). |
| **Motor de Workspace y Vigilancia** | `[repo: src-tauri/src/models/workspace.rs:80-95]`, `[repo: src-tauri/src/services/workspace_service.rs:121-156,1230-1377]`, `[repo: src-tauri/src/services/workspace_watcher.rs:52-133]` | Escaneo ligero de árbol (`sheet_count` y `total_sheet_count` sin leer cuerpos anidados en `open_workspace`); nuevo comando `workspace_load_folder` para cargar hojas bajo demanda; filtrado previo por `is_markdown_file` / `.order.json` en `WorkspaceWatcher`; actualización incremental de `sheets_index` y conteos tras escrituras/CRUD (`[spec: REQ-704]`, `[spec: REQ-705]`, `[spec: REQ-708]`). |
| **Frontera IPC y Puente TS** | `[repo: src-tauri/src/commands/workspace.rs:20-51]`, `[repo: src-tauri/src/lib.rs:18-69]`, `[repo: src-tauri/build.rs:8-50]`, `[repo: src-tauri/capabilities/default.json]`, `[repo: src/bridge/clioBridge.ts:354-540]`, `[repo: src/ipc/bindings.ts]` | Exponer `workspace_load_folder`, registrar capability `allow-workspace-load-folder`, actualizar `docs/contracts/ipc.md` y regenerar bindings TS (`[contrato: §3]`). *(No existe comando equivalente de carga parcial de carpetas en el repo actual, por eso se crea).* |
| **Árbol Lateral, Lista y Tablero** | `[repo: src/components/shell/LibrarySidebar.tsx:39-187,285-433]`, `[repo: src/components/shell/SheetListPane.tsx:76-280,416-489]`, `[repo: src/components/corkboard/CorkboardView.tsx:39-225]`, `[repo: src/store/workspaceStore.ts:78-150]` | Ramas colapsadas por defecto (`useState(false)`), toggle «Ocultar carpetas vacías», conmutador «Incluir subcarpetas» (desactivado por defecto), carga bajo clic de hijos y «Todas las hojas», contador transparente (`directas / totales`), e insignia de subcarpeta de origen en tarjetas (`[spec: REQ-704]`, `[spec: REQ-707]`, `[spec: REQ-708]`). |

---

## 3. Interfaces y Contratos

### 3.1 Alineación de serialización en exportación (`[contrato: §3]`, `[spec: REQ-702]`)
- **`ExportStyleId` (`[repo: src-tauri/src/models/export.rs:19-32]`):** fijar `#[serde(rename = "academic_apa_7")]` en `AcademicApa7` y `#[serde(rename = "novel_print_6x_9")]` en `NovelPrint6x9`, coincidiendo exactamente con `[repo: src/ipc/bindings.ts:382]`.
- **`PaperSize` (`[repo: src-tauri/src/models/export.rs:34-46]`):** fijar `#[serde(rename = "...")]` en `Kdp5x8` (`"kdp_5x_8"`), `Kdp525x8` (`"kdp_52_5x_8"`), `Kdp55x85` (`"kdp_5_5x_85"`) y `Kdp6x9` (`"kdp_6x_9"`), coincidiendo exactamente con `[repo: src/ipc/bindings.ts:396]`.
- **Compatibilidad:** Esta corrección alinea el backend Rust con los bindings TypeScript ya publicados; no altera firmas de comandos `v1` ni rompe consumidores actuales.

### 3.2 Extensiones retrocompatibles de modelos existentes (`[contrato: §3]`)
- **`UserSettings` / `SettingsPatch` (`[repo: src-tauri/src/models/settings.rs:136-202]`):**
  - `backup_enabled_workspaces: Vec<String>` en `UserSettings` (con `#[serde(default)]`) y `Option<Vec<String>>` en `SettingsPatch`.
  - `hide_empty_folders: bool` en `UserSettings` (con `#[serde(default)]`) y `Option<bool>` en `SettingsPatch`.
- **`FolderNode` (`[repo: src-tauri/src/models/workspace.rs:80-87]`):**
  - Añadir `#[serde(default)] pub loaded: bool` para distinguir en UI si las hojas directas de ese nodo ya fueron leídas e indexadas en la sesión.

### 3.3 Nuevo comando IPC `v1` (`[contrato: §3]`, `[spec: REQ-704]`, `[spec: REQ-707]`)
- **Nombre y firma:** `workspace_load_folder(folder_rel_path: String, recursive: bool) -> Result<WorkspaceSnapshot, AppError>` (`v1`).
- **Ejecución:** Dentro de `tokio::task::spawn_blocking` (realiza lectura de archivos `.md` y parseo YAML/Markdown en disco).
- **Seguridad:** Valida `folder_rel_path` con `resolve_contained_path` cuando no está vacío; rechaza traversal con `AppError::InvalidPath`.
- **Capability y registro:** `allow-workspace-load-folder` en `[repo: src-tauri/capabilities/default.json]`, incluido en `[repo: src-tauri/src/lib.rs:20-62]`, `[repo: src-tauri/build.rs:8-50]`, `docs/contracts/ipc.md` y regenerado en `[repo: src/ipc/bindings.ts]`.
- **Errores (`docs/error-taxonomy.md`):** Reutiliza `NotFound`, `InvalidPath`, `PermissionDenied`, `Internal` (cero variantes nuevas requeridas).

---

## 4. Modelo de Datos y Flujo de Estado

1. **Apertura ligera del espacio de trabajo (`[spec: REQ-704]`, `[spec: REQ-708]`):**
   - `open_workspace` ejecuta `scan_directory_light`: recorre directorios ignorando ocultos/sistema (`should_ignore_dir_name`), identifica archivos `.md`/`.markdown` (`is_markdown_file`) y cuenta `sheet_count` y `total_sheet_count` **sin llamar `fs::read` sobre archivos de subcarpetas ni abrir multimedia**.
   - Únicamente el directorio raíz (`rel_path == ""`) se parsea e indexa al abrir (`loaded = true`); todas las subcarpetas arrancan con `loaded = false` y colapsadas en el árbol lateral.
2. **Carga bajo demanda padre → hijo (`[spec: REQ-704]`, `[spec: REQ-707]`):**
   - Cuando el usuario selecciona o expande una carpeta hija (`loaded == false`), `workspaceStore` invoca `clioBridge.loadFolder(relPath, false)`. Rust lee y parsea únicamente los `.md` directos de `relPath`, marca `loaded = true` en ese `FolderNode`, fusiona sus `SheetSummary` en `sheets_index` y devuelve el `WorkspaceSnapshot` actualizado.
   - Si el usuario activa «Incluir subcarpetas» sobre una carpeta padre o selecciona «Todas las hojas», `workspaceStore` invoca `clioBridge.loadFolder(selectedFolderRelPath ?? "", true)`, cargando únicamente las ramas aún con `loaded == false` dentro de ese subárbol (y respetando en todo momento `cloud_detector` sin descargar placeholders).
3. **Mutación incremental del índice y vigilancia filtrada (`[spec: REQ-705]`, `[spec: REQ-708]`):**
   - `WorkspaceWatcher` evalúa primero `is_ignored_path` y verifica que el cambio afecte un `.md`/`.markdown`, `.order.json` o directorio visible **antes** de inspeccionar metadatos o ejecutar `fs::read` para *Write Fingerprints*. Los cambios en binarios/multimedia jamás disparan lecturas ni refrescos.
   - `save_sheet`, `create_sheet`, `create_folder`, `rename_item`, `trash_item`, `move_sheet`, `set_folder_order`, `update_sheet_meta` y el refresco del watcher actualizan de forma incremental la carpeta y nodos afectados sin invocar `open_workspace` recursivo completo sobre ramas no cargadas.
4. **Respaldo `.zip` en streaming y activación opt-in (`[spec: REQ-705]`, `[spec: REQ-706]`):**
   - `create_backup` crea `NamedTempFile` en `.clio/backups/` y abre `ZipWriter` directamente sobre el archivo temporal, transmitiendo entradas mediante `std::io::copy` con buffer acotado (`0` acumulación del `.zip` completo en RAM).
   - Solo incluye entradas que pasen la allowlist: `.md`, `.markdown`, `.bib`, archivos dentro de `.clio/` (excluyendo `backups/` y `snapshots/`), e imágenes locales referenciables (`.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`, `.gif`) cuyo tamaño sea `<= 15 MiB`. Archivos multimedia pesados (video, audio, ejecutables, ZIPs) e imágenes mayores al límite se omiten y se anotan en `_left-out-of-this-backup.txt` si superan el umbral.
   - Al abrir un directorio, `workspaceStore` comprueba `appStore.backupEnabledWorkspaces`: si la ruta está incluida, ejecuta `backupRunDaily()`; si no, muestra un toast discreto con botón de acción única «Activar respaldo diario» que persiste la ruta en `settings_update` y lanza el respaldo.

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED)

| `REQ-*` | Prueba nombrada | Tipo | Fallo RED esperado antes de implementar |
| :--- | :--- | :--- | :--- |
| `REQ-701` | `titlebar_single_click_on_nested_svg_triggers_action_without_drag_or_maximize` (`src/__tests__/titlebar-win-linux.test.tsx`) | `unit` (Vitest) | Al despachar `mousedown` + `click` con `detail: 1` directamente sobre el `<svg>` hijo de `toggle-library-btn` / `titlebar-export-btn`, el código actual llama `startDraggingWindow()` porque `SVGElement instanceof HTMLElement` es `false`. |
| `REQ-702` | `export_request_json_deserializes_all_ts_style_and_paper_enum_variants` (`src-tauri/src/services/export/mod.rs`) | `contract` (Rust) | `serde_json::from_str` falla con `unknown variant "academic_apa_7"` y `"kdp_6x_9"` para todos los estilos/tamaños con dígitos generados en `bindings.ts`. |
| `REQ-702` | `export_store_surfaces_plain_string_ipc_errors_instead_of_infinite_loading` (`src/__tests__/QuickExportPopover.test.tsx`) | `unit` (Vitest) | Ante error IPC no estructurado (`"invalid type..."` o mensaje plano), `exportStore` deja `error` como `undefined` y la UI muestra `"Generating preview…"` indefinidamente. |
| `REQ-703` | `quick_export_displays_clean_markdown_label_and_purpose_note` (`src/__tests__/QuickExportPopover.test.tsx`) | `unit` (Vitest) | La pestaña muestra `"Markdown"` sin el texto de propósito de limpieza/unificación (`Clean Markdown` / `Markdown limpio`). |
| `REQ-704` | `workspace_open_scans_counts_lightly_and_loads_children_lazily_via_load_folder` (`src-tauri/src/services/workspace_service.rs`) | `integration` (Rust) | `open_workspace` actualmente lee e indexa recursivamente todas las subcarpetas al arrancar y `workspace_load_folder` no existe. |
| `REQ-704` | `library_sidebar_starts_collapsed_filters_empty_folders_and_loads_on_click` (`src/__tests__/workspace-ui.test.tsx`) | `unit` (Vitest) | `FolderTreeBranch` inicia con `expanded = true`, no invoca carga perezosa ni ofrece toggle de carpetas vacías. |
| `REQ-705` | `backup_service_streams_to_disk_and_skips_non_project_multimedia_and_oversized_assets` (`src-tauri/src/services/backup_service.rs`) | `unit` (Rust) | `create_backup` incluye archivos `.mp4`/`.bin`/`.exe` en el `.zip` generado. |
| `REQ-705` | `workspace_watcher_ignores_binary_and_multimedia_writes_without_reading_bytes` (`src-tauri/src/services/workspace_watcher.rs`) | `integration` (Rust) | Al modificar un binario/video en el root observado, el watcher procesa el path en lugar de descartarlo antes de leerlo. |
| `REQ-706` | `open_workspace_skips_auto_backup_on_unregistered_folder_and_offers_opt_in_toast` (`src/__tests__/workspace-ui.test.tsx`) | `unit` (Vitest) | `openWorkspace` invoca `clioBridge.backupRunDaily()` incondicionalmente en toda carpeta abierta. |
| `REQ-707` | `sheetlist_and_corkboard_default_to_direct_sheets_and_toggle_subfolders_for_42_sample` (`src/__tests__/SheetListPane.sort.test.tsx` + `CorkboardView.test.tsx`) | `unit` (Vitest) | No existe conmutador «Incluir subcarpetas» ni insignia de subcarpeta de origen en tarjetas de Lista y Tablero. |
| `REQ-708` | `library_sidebar_renders_direct_and_total_counts_and_updates_incrementally` (`src/__tests__/workspace-ui.test.tsx` + `workspace_service.rs`) | `unit` + `integration` | El contador lateral muestra solo un número agregado (`42`) sin distinguir directas frente a totales (`6 / 42`). |

---

## 6. Secuenciación y Dependencias

Grafo acíclico de construcción (`T-701` a `T-710`):

1. **Pista A — Interacción Barra Superior (independiente):** `T-701`.
2. **Pista B — Pipeline Exportación (secuencial):** `T-702` → `T-703`.
3. **Pista C — Respaldos Seguros y Opt-in:** `T-704` → `T-705`.
4. **Pista D — Carga Perezosa, Vigilancia Filtrada y Navegación de Subcarpetas:** `T-706` → `T-707` → `T-708` → `T-709` *(donde `T-708` depende de `T-705` por `hide_empty_folders` y de `T-707` por `workspace_load_folder`)*.
5. **Cierre Etapa 7:** `T-710` (depende de `T-701`..`T-709`).

---

## 7. Riesgos y Decisiones Abiertas

| Riesgo / Decisión | Impacto | Responsable humano | Plazo / Mitigación |
| :--- | :--- | :--- | :--- |
| Actualización controlada de 2 tests heredados de Etapa 1 en `[repo: src-tauri/src/services/workspace_service.rs:1387-1474]` (`workspace_open_scans_nested_tree_without_modifying_any_file` y `workspace_open_indexes_200_nested_markdown_files_under_300ms`) para adaptarse al nuevo contrato perezoso (`open_workspace` + `load_folder("", true)`). | Medio — asegura que las pruebas previas validen el mismo presupuesto `< 300 ms` sin exigir lectura ansiosa prohibida por `REQ-704`. | Humano (aprobación del plan) | Al aprobar este `plan.md` previo a `T-707`. |
| Compatibilidad del modo demo navegador en `[repo: src/bridge/clioBridge.ts:526-536]` con `loaded` y `loadFolder`. | Bajo — mantiene funcional `npm test` y el entorno web sin Tauri. | Agente / Dev | Incluido en `T-707`. |
| Posibles enlaces rotos o cambios en `WorkspaceService` durante mutación incremental (`save_sheet`, `move_sheet`, `trash_item`) que desincronicen `sheet_count`/`total_sheet_count`. | Alto — contadores desfasados respecto a disco. | Agente / Dev | Cubierto por test de integración en `T-706` y `T-707` verificando consistencia exacta de conteos tras CRUD. |

---

## 8. Matriz de Trazabilidad Obligatoria

| `REQ-*` | `AC-*` | Sección del Plan | Test RED previsto | Tarea `T-NNN` |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-701` | `AC-701` | §2 | `titlebar_single_click_on_nested_svg_triggers_action_without_drag_or_maximize` | `T-701` |
| `REQ-702` | `AC-702` | §3.1, §5 | `export_request_json_deserializes_all_ts_style_and_paper_enum_variants` / `export_store_surfaces_plain_string_ipc_errors_instead_of_infinite_loading` | `T-702`, `T-703` |
| `REQ-703` | `AC-703` | §2 | `quick_export_displays_clean_markdown_label_and_purpose_note` | `T-703` |
| `REQ-704` | `AC-704` | §3.3, §4 | `workspace_open_scans_counts_lightly_and_loads_children_lazily_via_load_folder` / `library_sidebar_starts_collapsed_filters_empty_folders_and_loads_on_click` | `T-707`, `T-708` |
| `REQ-705` | `AC-705` | §4 | `backup_service_streams_to_disk_and_skips_non_project_multimedia_and_oversized_assets` / `workspace_watcher_ignores_binary_and_multimedia_writes_without_reading_bytes` | `T-704`, `T-706` |
| `REQ-706` | `AC-706` | §3.2, §4 | `open_workspace_skips_auto_backup_on_unregistered_folder_and_offers_opt_in_toast` | `T-705` |
| `REQ-707` | `AC-707` | §2, §4 | `sheetlist_and_corkboard_default_to_direct_sheets_and_toggle_subfolders_for_42_sample` | `T-709` |
| `REQ-708` | `AC-708` | §4 | `library_sidebar_renders_direct_and_total_counts_and_updates_incrementally` | `T-707`, `T-708`, `T-709` |

---

## 9. Checklist de Salida de Fase 4

- [x] 100 % de `REQ-*` mapeados en el plan y en la matriz de trazabilidad.
- [x] 100 % de rutas y APIs ancladas (`[repo]`, `[spec]` o `[contrato]`).
- [x] Cero código de implementación en el plan.
- [x] Decisiones abiertas con responsable y plazo.
