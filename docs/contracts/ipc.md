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
| `fs_create_folder` | `v1` | `parent_rel_path: String, name: String` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `Internal` | `default` (`allow-fs-create-folder`) | Etapa 1 (`ACTIVO`) |
| `fs_create_sheet` | `v1` | `parent_rel_path: String, name: String` | `CreateSheetResult` | `NotFound`, `InvalidPath`, `AlreadyExists`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `default` (`allow-fs-create-sheet`) | Etapa 1 (`ACTIVO`) |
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

### 2.2 Eventos Activos (Rust → Frontend)

| Evento | Versión | Payload | Emisor (módulo Rust) | Consumidor (módulo Frontend) | Etapa |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `fs://workspace-delta` (`WorkspaceDeltaEvent`) | `v1` | `WorkspaceDeltaEvent { snapshot, changed_paths }` | `services/workspace_watcher.rs` → `commands/workspace.rs` | `src/bridge/clioBridge.ts` → `src/store/workspaceStore.ts` | Etapa 1 (`ACTIVO`) |
| `fs://conflict-resolved` (`ConflictResolvedEvent`) | `v1` | `ConflictResolvedEvent { original_rel_path, conflict_rel_path, conflict_file_name }` | `commands/workspace.rs` (`sheet_save`) | `src/bridge/clioBridge.ts` → `src/store/editorStore.ts` | Etapa 2 (`ACTIVO`) |

---

## 3. Catálogo de Contratos Planificados (Referencia desde `Clio.md`)

> **Importante:** Las entradas siguientes **no son contratos activos**. Pasan a la Sección 2 únicamente cuando superan la Fase 4 (`plan.md`) de su etapa correspondiente con firmas definitivas.

| Etapa | Tipo | Identificador previsto | Propósito conceptual |
| :--- | :--- | :--- | :--- |
| Etapa 4 | Comando | `sheet_update_meta` | Actualiza únicamente el bloque YAML (`goal`, `keywords`, `synopsis`, `status`, `.bib`) sin tocar el cuerpo. |
| Etapa 4 | Comando | `snapshot_take` | Congela una instantánea manual o diaria en `.clio/snapshots/`. |
| Etapa 4 | Comando | `snapshot_diff` | Calcula diferencias línea/palabra en Rust vía `similar` entre una instantánea y el estado actual. |
| Etapa 4 | Comando | `darling_stash` | Rescata un pasaje descartado en `.clio/darlings.json` preservando su origen. |
| Etapa 5 | Comando | `export_render_preview` | Ejecuta `ExportPipeline` en memoria y devuelve vista previa para el Quick Export Popover. |
| Etapa 5 | Comando | `export_write_file` | Compila y escribe a disco el destino final (`.txt`, `.rtf`, `.md`, `.textbundle`, `.textpack`, `.html`, `.epub`, `.pdf`, `.docx`). |
| Etapa 5 | Evento | `export://progress` | Progreso de compilación para manuscritos extensos o invocación de Pandoc. |
| Etapa 6 | Comando | `spell_check_sheet` | Tokeniza cuerpo Markdown y verifica palabras bajo demanda vía `spellbook`. |
| Etapa 6 | Comando | `spell_suggest` / `spell_learn` | Sugerencias ortográficas y aprendizaje de vocabulario personalizado. |
| Etapa 6 | Comando | `import_execute` | Importa bibliotecas heredadas de NEO (sin modificar la original) o manuscritos externos. |
