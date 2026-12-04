# Contratos IPC — Proyecto Clio

> **Fuente única de verdad de la frontera Rust ↔ Frontend.**
> Regla SDD (`stacks/tauri.md §1`): Ningún comando `#[tauri::command]` ni evento (`emit`) puede existir en el código fuente sin estar registrado en la sección **Contratos Activos** con su firma exacta, tipo de retorno, variante de error y capability.

---

## 1. Convenciones de Contratos

- **Versionado de contrato:** `v1` para todas las firmas iniciales. Cualquier cambio incompatible exige consulta humana (Punto Quirúrgico #1 del SDD) y decisión explícita entre versionar (`v2`) o migrar consumidores.
- **Formato de error:** Todos los comandos devuelven `Result<T, AppError>` (ver [docs/error-taxonomy.md](../error-taxonomy.md)).
- **Nomenclatura:**
  - Comandos: `dominio_accion` en `snake_case` (ej. `app_bootstrap`, `sheet_read`, `export_render_preview`).
  - Eventos Rust → Frontend: `dominio://nombre-evento` en `kebab-case` (ej. `fs://workspace-delta`).
- **Estados posibles:** `PLANIFICADO` (aún no implementado, referencia de `Clio.md`) · `ACTIVO` (implementado, testeado y presente en `generate_handler!`) · `DEPRECADO` (marcado para retiro).

---

## 2. Contratos Activos (Auditados en Fase 7)

> **Estado actual:** Fase 0 (Sin código fuente implementado). Esta tabla debe coincidir al 100% con `generate_handler!` y `src-tauri/capabilities/*.json` a partir de la Etapa 0.

### 2.1 Comandos Activos

| Comando | Versión | Argumentos | Retorno (`Ok`) | Errores (`AppError`) | Capability | Etapa |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `app_bootstrap` | `v1` | *(ninguno)* | `BootstrapPayload` | `Internal` *(recupera silenciosamente ante config corrupta)* | `default` (`allow-app-bootstrap`) | Etapa 0 (`ACTIVO`) |
| `settings_update` | `v1` | `patch: SettingsPatch` | `UserSettings` | `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-settings-update`) | Etapa 0 (`ACTIVO`) |
| `workspace_open` | `v1` | `root_path: String` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `PermissionDenied`, `Internal` | `default` (`allow-workspace-open`) | Etapa 1 (`ACTIVO`) |
| `workspace_mount_folder` | `v1` | `root_path: String` | `MountedWorkspacePayload` | `NotFound`, `InvalidPath`, `PermissionDenied`, `Internal` | `default` (`allow-workspace-mount-folder`) | Etapa 8 (`ACTIVO`) |
| `workspace_unmount_folder` | `v1` | `root_id: String` | `SessionRootsPayload` | `NotFound`, `Internal` | `default` (`allow-workspace-unmount-folder`) | Etapa 8 (`ACTIVO`) |
| `workspace_list_mounted` | `v1` | *(ninguno)* | `SessionRootsPayload` | `Internal` | `default` (`allow-workspace-list-mounted`) | Etapa 8 (`ACTIVO`) |
| `workspace_load_folder` | `v1` | `folder_rel_path: String, recursive: bool` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `PermissionDenied`, `Internal` | `default` (`allow-workspace-load-folder`) | Etapa 7 (`ACTIVO`) |
| `fs_create_folder` | `v1` | `parent_rel_path: String, name: String` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `Internal` | `default` (`allow-fs-create-folder`) | Etapa 1 (`ACTIVO`) |
| `fs_create_sheet` | `v1` | `parent_rel_path: String, name: String` | `CreateSheetResult` | `NotFound`, `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-create-sheet`) | Etapa 1 (`ACTIVO`) |
| `fs_duplicate_sheet` | `v1` | `rel_path: String` | `CreateSheetResult` | `NotFound`, `InvalidPath`, `MalformedFrontmatter`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-duplicate-sheet`) | Etapa 10 (`ACTIVO`) |
| `fs_create_sheet_after` | `v1` | `parent_rel_path: String, after_file_name: String, name: String` | `CreateSheetResult` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-create-sheet-after`) | Etapa 10 (`ACTIVO`) |
| `fs_rename_item` | `v1` | `rel_path: String, new_name: String` | `RenameItemResult` | `NotFound`, `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `Internal` | `default` (`allow-fs-rename-item`) | Etapa 1 (`ACTIVO`) |
| `fs_trash_item` | `v1` | `rel_path: String` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `TrashFailed`, `PermissionDenied`, `Internal` | `default` (`allow-fs-trash-item`) | Etapa 1 (`ACTIVO`) |
| `sheet_read_preview` | `v1` | `rel_path: String` | `SheetPreview` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `PermissionDenied`, `Internal` | `default` (`allow-sheet-read-preview`) | Etapa 1 (`ACTIVO`) |
| `sheet_read` | `v1` | `rel_path: String` | `SheetDocument` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `PermissionDenied`, `Internal` | `default` (`allow-sheet-read`) | Etapa 2 (`ACTIVO`) |
| `sheet_save` | `v1` | `rel_path: String, body_markdown: String, expected_hash: String` | `SheetSaveResult` | `NotFound`, `InvalidPath`, `MalformedFrontmatter`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-sheet-save`) | Etapa 2 (`ACTIVO`) |
| `folder_set_order` | `v1` | `folder_rel_path: String, ordered_names: Vec<String>` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-folder-set-order`) | Etapa 3 (`ACTIVO`) |
| `fs_move_item` | `v1` | `source_rel_path: String, target_folder_rel_path: String` | `MoveItemResult` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-move-item`) | Etapa 3 (`ACTIVO`) |
| `sort_rules_get` | `v1` | *(ninguno)* | `WorkspaceSortRules` | `NotFound`, `Internal` | `default` (`allow-sort-rules-get`) | Etapa 3 (`ACTIVO`) |
| `sort_rule_set` | `v1` | `folder_rel_path: String, rule: SortRuleKind` | `WorkspaceSortRules` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-sort-rule-set`) | Etapa 3 (`ACTIVO`) |
| `index_query_filter` | `v1` | `query: SmartFilterQuery` | `Vec<SheetSummary>` | `NotFound`, `Internal` | `default` (`allow-index-query-filter`) | Etapa 3 (`ACTIVO`) |
| `filters_list` | `v1` | *(ninguno)* | `SavedFiltersPayload` | `NotFound`, `Internal` | `default` (`allow-filters-list`) | Etapa 3 (`ACTIVO`) |
| `filters_save_all` | `v1` | `filters: Vec<SavedSmartFilter>` | `SavedFiltersPayload` | `NotFound`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-filters-save-all`) | Etapa 3 (`ACTIVO`) |
| `sheets_read_batch` | `v1` | `rel_paths: Vec<String>` | `Vec<BatchSheetItem>` | `NotFound`, `Internal` | `default` (`allow-sheets-read-batch`) | Etapa 3 (`ACTIVO`) |
| `sheet_split_at_offset` | `v1` | `rel_path: String, markdown_before: String, markdown_after: String, expected_hash: String` | `SplitSheetResult` | `NotFound`, `InvalidPath`, `MalformedFrontmatter`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-sheet-split-at-offset`) | Etapa 3 (`ACTIVO`) |
| `sheet_update_meta` | `v1` | `rel_path: String, patch: SheetMetaPatch` | `UpdateMetaResult` | `NotFound`, `InvalidPath`, `MalformedFrontmatter`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-sheet-update-meta`) | Etapa 4 (`ACTIVO`) |
| `daily_counts_get` | `v1` | *(ninguno)* | `DailyCountsPayload` | `NotFound`, `Internal` | `default` (`allow-daily-counts-get`) | Etapa 4 (`ACTIVO`) |
| `sheet_notes_get` | `v1` | `rel_path: String` | `String` | `NotFound`, `InvalidPath`, `Internal` | `default` (`allow-sheet-notes-get`) | Etapa 4 (`ACTIVO`) |
| `sheet_notes_save` | `v1` | `rel_path: String, notes: String` | `String` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-sheet-notes-save`) | Etapa 4 (`ACTIVO`) |
| `snapshot_list` | `v1` | `rel_path: String` | `Vec<SnapshotEntry>` | `NotFound`, `InvalidPath`, `Internal` | `default` (`allow-snapshot-list`) | Etapa 4 (`ACTIVO`) |
| `snapshot_take` | `v1` | `rel_path: String, kind: SnapshotKind, label: Option<String>` | `SnapshotEntry` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-snapshot-take`) | Etapa 4 (`ACTIVO`) |
| `snapshot_diff` | `v1` | `rel_path: String, snapshot_id: String` | `SnapshotDiffResult` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `Internal` | `default` (`allow-snapshot-diff`) | Etapa 4 (`ACTIVO`) |
| `snapshot_restore` | `v1` | `rel_path: String, snapshot_id: String` | `RestoreSnapshotResult` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-snapshot-restore`) | Etapa 4 (`ACTIVO`) |
| `darlings_list` | `v1` | *(ninguno)* | `DarlingsPayload` | `NotFound`, `Internal` | `default` (`allow-darlings-list`) | Etapa 4 (`ACTIVO`) |
| `darling_stash` | `v1` | `source_rel_path: String, markdown: String` | `DarlingEntry` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-darling-stash`) | Etapa 4 (`ACTIVO`) |
| `darling_delete` | `v1` | `id: String` | `DarlingsPayload` | `NotFound`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-darling-delete`) | Etapa 4 (`ACTIVO`) |
| `export_render_preview` | `v1` | `request: ExportRequest` | `ExportPreviewResult` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `ExportTemplateNotFound`, `ExportCompileFailed`, `Internal` | `default` (`allow-export-render-preview`) | Etapa 5 (`ACTIVO`) |
| `export_write_file` | `v1` | `request: ExportRequest, output_path: String` | `ExportWriteResult` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `ExportTemplateNotFound`, `ExportCompileFailed`, `Internal` | `default` (`allow-export-write-file`, `dialog:allow-save`) | Etapa 5 (`ACTIVO`) |
| `spell_check_sheet` | `v1` | `rel_path: String, lang: Option<String>` | `SpellCheckResult` | `NotFound`, `InvalidPath`, `CloudPlaceholder`, `Internal` | `default` (`allow-spell-check-sheet`) | Etapa 6 (`ACTIVO`) |
| `spell_suggest` | `v1` | `word: String, lang: Option<String>` | `Vec<String>` | `Internal` | `default` (`allow-spell-suggest`) | Etapa 6 (`ACTIVO`) |
| `spell_learn` | `v1` | `word: String` | `Vec<String>` | `InvalidPath`, `AtomicWriteFailed`, `Internal` | `default` (`allow-spell-learn`) | Etapa 6 (`ACTIVO`) |
| `spell_list_languages` | `v1` | *(ninguno)* | `Vec<SpellLanguageInfo>` | `Internal` | `default` (`allow-spell-list-languages`) | Etapa 6 (`ACTIVO`) |
| `backup_create_now` | `v1` | *(ninguno)* | `BackupResult` | `NotFound`, `AtomicWriteFailed`, `Internal` | `default` (`allow-backup-create-now`) | Etapa 6 (`ACTIVO`) |
| `backup_run_daily` | `v1` | *(ninguno)* | `Option<BackupResult>` | `NotFound`, `AtomicWriteFailed`, `Internal` | `default` (`allow-backup-run-daily`) | Etapa 6 (`ACTIVO`) |
| `backup_list` | `v1` | *(ninguno)* | `Vec<BackupEntry>` | `NotFound`, `Internal` | `default` (`allow-backup-list`) | Etapa 6 (`ACTIVO`) |
| `import_neo_library` | `v1` | `source_neo_dir: String, target_clio_dir: String` | `ImportResult` | `NotFound`, `InvalidPath`, `AtomicWriteFailed`, `Internal` | `default` (`allow-import-neo-library`, `dialog:allow-open`) | Etapa 6 (`ACTIVO`) |
| `import_manuscript_files` | `v1` | `source_paths: Vec<String>, target_folder_rel_path: String` | `ImportResult` | `NotFound`, `InvalidPath`, `AtomicWriteFailed`, `Internal` | `default` (`allow-import-manuscript-files`, `dialog:allow-open`) | Etapa 6 (`ACTIVO`) |

### 2.2 Eventos Activos (Rust → Frontend)

| Evento | Versión | Payload | Emisor (módulo Rust) | Consumidor (módulo Frontend) | Etapa |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `fs://workspace-delta` (`WorkspaceDeltaEvent`) | `v1` | `WorkspaceDeltaEvent { snapshot, changed_paths, root_id }` | `services/workspace_watcher.rs` → `commands/workspace.rs` | `src/bridge/clioBridge.ts` → `src/store/workspaceStore.ts` | Etapa 1 / Etapa 8 (`ACTIVO`) |
| `fs://conflict-resolved` (`ConflictResolvedEvent`) | `v1` | `ConflictResolvedEvent { original_rel_path, conflict_rel_path, conflict_file_name }` | `commands/workspace.rs` (`sheet_save`) | `src/bridge/clioBridge.ts` → `src/store/editorStore.ts` | Etapa 2 (`ACTIVO`) |
| `export://progress` (`ExportProgressEvent`) | `v1` | `ExportProgressEvent { stage, percent, detail }` | `services/export/mod.rs` → `commands/export.rs` | `src/bridge/clioBridge.ts` → `src/store/exportStore.ts` | Etapa 5 (`ACTIVO`) |
| `import://progress` (`ImportProgressEvent`) | `v1` | `ImportProgressEvent { stage, percent, detail }` | `services/import_service.rs` → `commands/import.rs` | `src/bridge/clioBridge.ts` → `src/store/workspaceStore.ts` | Etapa 6 (`ACTIVO`) |

---

## 3. Catálogo de Contratos Planificados (Roadmap `v1.1` / `v1.2`)

> **Estado:** Todos los contratos de las Etapas 0 a 10 son **Contratos Activos** (`47` comandos `v1` y `4` eventos tipados en la Sección 2). Los siguientes cambios y comandos corresponden a las **Etapas 11 y 12** (`PLANIFICADO` — pendientes de aprobación en sus respectivas fases SDD antes de tocar código).

| Comando / Contrato | Versión | Firma o cambio planificado | Retorno (`Ok`) / Alcance | Capability requerida | Etapa | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `export_render_preview` / `export_write_file` *(alineación `ExportStyleId`, `PaperSize`)* | `v1` | Corrección de `#[serde(rename = "...")]` en Rust para igualar 1:1 las variantes TS (`academic_apa_7`, `novel_print_6x_9`, `kdp_5x_8`, `kdp_52_5x_8`, `kdp_5_5x_85`, `kdp_6x_9`), sin romper firma ni bindings públicos. | `ExportPreviewResult` / `ExportWriteResult` | Existentes (`allow-export-render-preview`, `allow-export-write-file`) | Etapa 7 | `ACTIVO (Etapa 7)` |
| `UserSettings` / `SettingsPatch` *(preferencias de respaldo y navegación)* | `v1` | Extensión retrocompatible (`#[serde(default)]`): `backup_enabled_workspaces: Vec<String>`, `hide_empty_folders: bool`. | `BootstrapPayload` / `UserSettings` | Existente (`allow-settings-update`) | Etapa 7 | `ACTIVO (Etapa 7)` |
| `FolderNode` *(carga perezosa)* + `workspace_load_folder` | `v1` | Promovido a Sección 2 (`folder_rel_path: String, recursive: bool` + `#[serde(default)] loaded: bool` en `FolderNode`). | `WorkspaceSnapshot` | `default` (`allow-workspace-load-folder`) | Etapa 7 | `ACTIVO (Etapa 7)` |
| `workspace_mount_folder` | `v1` | `root_path: String` | `MountedWorkspacePayload` *(integra un directorio adicional en la sesión temporal con vigilancia filtrada independiente)* | `default` (`allow-workspace-mount-folder`) | Etapa 8 | `ACTIVO (Etapa 8)` |
| `workspace_unmount_folder` | `v1` | `root_id: String` | `SessionRootsPayload` *(suelta individualmente una raíz montada deteniendo su watcher y liberando su índice en RAM sin modificar archivos ni YAML en disco)* | `default` (`allow-workspace-unmount-folder`) | Etapa 8 | `ACTIVO (Etapa 8)` |
| `workspace_list_mounted` | `v1` | *(ninguno)* | `SessionRootsPayload` *(lista los directorios montados actualmente en la sesión)* | `default` (`allow-workspace-list-mounted`) | Etapa 8 | `ACTIVO (Etapa 8)` |
| `UserSettings` / `SettingsPatch` *(sesión temporal y Estantería)* | `v1` | Extensión retrocompatible (`#[serde(default)]`): arranque siempre limpio + parche explícito de `recent_workspaces` para quitar entradas de la Estantería sin borrar el disco. | `BootstrapPayload` / `UserSettings` | Existente (`allow-settings-update`) | Etapa 8 | `ACTIVO (Etapa 8)` |
| `fs_duplicate_sheet` | `v1` | `rel_path: String` | `CreateSheetResult` *(copia atómica junto al original e inserción inmediata en `.order.json`)* | `default` (`allow-fs-duplicate-sheet`) | Etapa 10 | `ACTIVO (Etapa 10)` |
| `fs_create_sheet_after` | `v1` | `parent_rel_path: String, after_file_name: String, name: String` | `CreateSheetResult` *(creación atómica posicionada inmediatamente después de la tarjeta origen)* | `default` (`allow-fs-create-sheet-after`) | Etapa 10 | `ACTIVO (Etapa 10)` |
| `workspace_search_global` | `v1` | `query: GlobalSearchQuery` *(texto exacto o Regex, alcance carpeta/proyecto)* | `Vec<GlobalSearchMatchGroup>` | `default` (`allow-workspace-search-global`) | Etapa 11 | `PLANIFICADO` |
| `workspace_replace_global` | `v1` | `query: GlobalSearchQuery, replacement: String, target_rel_paths: Option<Vec<String>>` | `GlobalReplaceResult` *(con snapshot previo automático por hoja modificada)* | `default` (`allow-workspace-replace-global`) | Etapa 11 | `PLANIFICADO` |
| `sheets_merge` | `v1` | `rel_paths: Vec<String>, target_name: Option<String>` | `MergeSheetsResult` *(consolidando notas y respaldando originales en `.clio/snapshots` / Papelera)* | `default` (`allow-sheets-merge`) | Etapa 11 | `PLANIFICADO` |
| `templates_list` / `fs_create_sheet_from_template` | `v1` | `templates_list()` / `(parent_rel_path: String, template_id: String, name: String)` | `Vec<SheetTemplateInfo>` / `CreateSheetResult` | `default` (`allow-templates-list`, `allow-fs-create-sheet-from-template`) | Etapa 11 | `PLANIFICADO` |
| `SheetMetadata` / `SheetMetaPatch` *(`include_in_compile`)* | `v1` | Extensión YAML retrocompatible (`#[serde(default = "default_true")] include_in_compile: bool`). | `UpdateMetaResult` / `ExportRequest` | Existente (`allow-sheet-update-meta`) | Etapa 11 | `PLANIFICADO` |
| `EditorSettings` *(Modo Poesía)* | `v1` | Extensión retrocompatible (`#[serde(default)]`): `poetry_mode: bool`, `poetry_alignment: PoetryAlignment`, `poetry_show_syllables: bool`. | `UserSettings` | Existente (`allow-settings-update`) | Etapa 12 | `PLANIFICADO` |

> **Nota (Punto Quirúrgico #1 SDD — Etapa 8):** Al redactar `docs/specs/etapa-8/plan.md`, se decidirá explícitamente la estrategia de direccionamiento multi-raíz para comandos existentes (`sheet_read`, `sheet_save`, `fs_create_*`, etc.) —p. ej., `root_id` opcional retrocompatible o parámetro `root_id` versionado— preservando compatibilidad con los contratos `v1`.
