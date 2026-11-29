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

### 2.2 Eventos Activos (Rust → Frontend)

| Evento | Versión | Payload | Emisor (módulo Rust) | Consumidor (módulo Frontend) | Etapa |
| :--- | :--- | :--- | :--- | :--- | :--- |
| *(ninguno activo aún)* | — | — | — | — | — |

---

## 3. Catálogo de Contratos Planificados (Referencia desde `Clio.md`)

> **Importante:** Las entradas siguientes **no son contratos activos**. Pasan a la Sección 2 únicamente cuando superan la Fase 4 (`plan.md`) de su etapa correspondiente con firmas definitivas.

| Etapa | Tipo | Identificador previsto | Propósito conceptual |
| :--- | :--- | :--- | :--- |
| Etapa 1 | Comando (`v1`) | `sheet_read_preview(rel_path: String) -> Result<SheetPreview, AppError>` | Diseñado en `docs/specs/etapa-1/plan.md §3.1`. |
| Etapa 1 | Comando (`v1`) | `fs_create_folder(parent_rel_path: String, name: String) -> Result<WorkspaceSnapshot, AppError>` | Diseñado en `docs/specs/etapa-1/plan.md §3.1`. |
| Etapa 1 | Comando (`v1`) | `fs_create_sheet(parent_rel_path: String, name: String) -> Result<CreateSheetResult, AppError>` | Diseñado en `docs/specs/etapa-1/plan.md §3.1`. |
| Etapa 1 | Comando (`v1`) | `fs_rename_item(rel_path: String, new_name: String) -> Result<RenameItemResult, AppError>` | Diseñado en `docs/specs/etapa-1/plan.md §3.1`. |
| Etapa 1 | Comando (`v1`) | `fs_trash_item(rel_path: String) -> Result<WorkspaceSnapshot, AppError>` | Diseñado en `docs/specs/etapa-1/plan.md §3.1`. |
| Etapa 1 | Evento (`v1`) | `fs://workspace-delta` (`WorkspaceDeltaEvent`) | Diseñado en `docs/specs/etapa-1/plan.md §3.1`. |
| Etapa 2 | Comando | `sheet_read` | Lee una hoja `.md` devolviendo metadatos YAML separados, cuerpo Markdown limpio y `diskHash`. |
| Etapa 2 | Comando | `sheet_save` | Escritura atómica durable de cuerpo Markdown conservando YAML, con validación optimista de `expectedHash`. |
| Etapa 2 | Evento | `fs://conflict-resolved` | Informa la creación no destructiva de una hoja gemela de conflicto ante edición externa concurrente. |
| Etapa 3 | Comando | `folder_set_order` | Persiste atómicamente el orden manual en `.order.json` tras arrastrar hojas o carpetas. |
| Etapa 3 | Comando | `sheets_read_batch` | Carga coordinada de múltiples hojas para el Modo *Glue*. |
| Etapa 3 | Comando | `sheet_split_at_offset` | Divide una hoja en la posición del cursor creando un nuevo archivo `.md` consecutivo en `.order.json`. |
| Etapa 3 | Comando | `index_query_filter` | Evalúa filtros inteligentes (etiquetas, metas, fechas, búsqueda) sobre `WorkspaceIndex`. |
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
