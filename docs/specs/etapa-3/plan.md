# Plan Técnico — Etapa 3: Tres Paneles Redimensionables, Ordenación y Seriación de `.md`, Filtros Inteligentes y Modo *Glue*

> **Regla anti-alucinación (Fase 4.3):** Toda afirmación técnica (ruta, tipo, comando, evento) lleva una ancla explícita: `[repo: ruta:línea]`, `[spec: REQ-XXX]` o `[contrato: §X]`. Este documento no contiene código de implementación.

---

## 0. Restricciones Globales

- **Alcance Desktop Horizontal (`>= 1024px`) y Windows-First:** Ancho mínimo de ventana `1024px` (`[repo: clio/src-tauri/src/lib.rs:97]`, `docs/constitution.md §3.3`).
- **Soberanía de archivos `.md` puros:** Prohibido concatenar físicamente archivos `.md` en disco o serializar marcas visuales en ellos (`docs/constitution.md §2.1`, `§2.6`, `[spec: REQ-309]`).
- **Escrituras atómicas durables y supresión de eco:** Toda escritura de `.order.json`, `.clio/filters.json`, `.clio/sort-rules.json`, archivos divididos y movimientos utiliza archivo temporal en el mismo volumen + `sync_all()` + renombrado atómico + registro en `WriteFingerprintRegistry` (`docs/constitution.md §2.3–§2.4`, `[repo: clio/src-tauri/src/services/workspace_service.rs:58]`).
- **Modo *Glue* sin fusión destructiva:** Cada `.md` dentro de *Glue* vive en su propia instancia aislada de `CodeMirror 6` con historial `undo/redo`, estado `dirty` y `expectedHash` independientes (`docs/constitution.md §3.4`, `[spec: REQ-310]`, `[spec: REQ-311]`).
- **Resolución automática no destructiva de conflictos:** Misma política que Etapa 2 por archivo `.md` sin modales que interrumpan la escritura (`docs/constitution.md §1.2–§1.3`, decisión Fase 3 Q1, `[spec: REQ-314]`).
- **Cero `unwrap()`, `expect()` ni `panic!()` en comandos IPC:** Todos los comandos nuevos devuelven `Result<T, AppError>` y ejecutan I/O de disco dentro de `tokio::task::spawn_blocking` (`docs/constitution.md §4.1`, `stacks/tauri.md §1`).
- **Puente IPC único:** Prohibido llamar `invoke()` fuera de `clio/src/bridge/clioBridge.ts` y los bindings autogenerados en `clio/src/ipc/bindings.ts` (`[repo: clio/src-tauri/src/lib.rs:60]`, `stacks/tauri.md §2`).
- **Validación estricta de rutas:** Toda ruta relativa y nombre de archivo/carpeta pasa por `resolve_contained_path` y `validate_single_segment_name` (`[repo: clio/src-tauri/src/services/workspace_service.rs:19]`, `docs/constitution.md §4.2`).
- **Regla estricta de pruebas Rust:** Ejecutar pruebas Rust exclusivamente con `cargo test --manifest-path clio/src-tauri/Cargo.toml` (`AGENTS.md §4`).

---

## 1. Contexto y Anclaje

Este plan implementa los 14 requisitos clarificados de [docs/specs/etapa-3/spec.md](spec.md) (`REQ-301` a `REQ-314`).

Hallazgos del *technical discovery* que anclan el diseño:
- `WorkspaceService` (`[repo: clio/src-tauri/src/services/workspace_service.rs:53]`) ya mantiene `sheets_index: DashMap<String, SheetSummary>`, `active_root`, `fingerprints` y `cloud_detector`.
- `SheetSummary` (`[repo: clio/src-tauri/src/models/workspace.rs:25]`) ya expone `rel_path`, `folder_rel_path`, `file_name`, `title`, `excerpt`, `word_count`, `modified_ms`, `metadata` (`keywords`, `status`, `goal`), `frontmatter_malformed` e `is_cloud_placeholder`, cubriendo el 100% de los atributos requeridos por el motor de filtros.
- `order_resolver.rs` (`[repo: clio/src-tauri/src/services/order_resolver.rs:65]`) ya lee `.order.json` (`Vec<String>`) con respaldo `natural_cmp`, sin crear archivos espontáneamente.
- `PanelLayoutState` (`[repo: clio/src-tauri/src/models/settings.rs:41]`) ya persiste la visibilidad de los paneles y puede extenderse con campos opcionales `#[serde(default)]` sin romper archivos `settings.json` de Etapas 0–2.
- `EditorCanvas` (`[repo: clio/src/editor/EditorCanvas.tsx:17]`) y `EditorStage` (`[repo: clio/src/components/shell/EditorStage.tsx:18]`) gestionan actualmente una única hoja; en Etapa 3 el núcleo de extensiones CM6 se reutilizará para montar instancias individuales o apiladas en `<GlueEditorStack />`.

---

## 2. Arquitectura y Componentes

### 2.1 Backend Rust (`clio/src-tauri/`)

| Componente | Estado | Ancla / Justificación |
| :--- | :--- | :--- |
| `models/settings.rs` (`PanelLayoutState`) | **Extendido** | `[repo: clio/src-tauri/src/models/settings.rs:41]` — añade `library_width: Option<u16>` y `sheet_list_width: Option<u16>` con `#[serde(default)]` (`[spec: REQ-301]`). |
| `models/workspace.rs` | **Extendido** | `[repo: clio/src-tauri/src/models/workspace.rs:1]` — añade `MoveItemResult`, `SortRuleKind`, `WorkspaceSortRules`, `SmartFilterQuery`, `KeywordMatchMode`, `GoalFilterState`, `SavedSmartFilter`, `BatchSheetItem`, `SplitSheetResult` (`[contrato: §3]`). |
| `services/order_resolver.rs` | **Extendido** | `[repo: clio/src-tauri/src/services/order_resolver.rs:65]` — añade lectura/escritura atómica de `.order.json` y helper de actualización al mover o dividir archivos (`[spec: REQ-303]`, `[spec: REQ-304]`, `[spec: REQ-312]`). |
| `services/filter_engine.rs` | **Nuevo** | Justificación: no existe evaluador de consultas compuestas ni persistencia `.clio/filters.json` / `.clio/sort-rules.json` en el repo. Evalúa `SmartFilterQuery` en memoria sobre `DashMap<String, SheetSummary>` en `< 10 ms` y gestiona persistencia atómica con `schema_version: 1` y recuperación silenciosa (`[spec: REQ-305]`, `[spec: REQ-306]`, `[spec: REQ-307]`). |
| `services/workspace_service.rs` | **Extendido** | `[repo: clio/src-tauri/src/services/workspace_service.rs:53]` — incorpora `set_folder_order`, `move_sheet`, `read_sheets_batch`, `split_sheet_at_offset`, `query_smart_filter`, `list_saved_filters`, `save_all_filters`, `get_sort_rules`, `set_sort_rule` (`[contrato: §3]`). |
| `commands/workspace.rs` + `lib.rs` + `capabilities/default.json` | **Extendido** | `[repo: clio/src-tauri/src/commands/workspace.rs:1]`, `[repo: clio/src-tauri/src/lib.rs:15]`, `[repo: clio/src-tauri/capabilities/default.json:6]` — registra los 9 nuevos comandos IPC en `specta_builder()` y permisos `allow-*` en `default.json` (`[contrato: §3]`). |

### 2.2 Frontend React 19 + TypeScript (`clio/src/`)

- **Nuevas dependencias npm (`clio/package.json`):** `@tanstack/react-virtual`, `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` (`[spec: REQ-302]`, `[spec: REQ-303]`, `[spec: REQ-304]`, previsto en `Clio.md §3.B`).

| Componente | Estado | Ancla / Justificación |
| :--- | :--- | :--- |
| `bridge/clioBridge.ts` + `ipc/bindings.ts` | **Extendido** | `[repo: clio/src/bridge/clioBridge.ts:1]` — expone wrappers tipados y soporte *browser-fallback* para los 9 nuevos comandos IPC (`[contrato: §3]`). |
| `store/appStore.ts` | **Extendido** | `[repo: clio/src/store/appStore.ts:25]` — añade `setLibraryWidth(width)` y `setSheetListWidth(width)` con acotado seguro y persistencia vía `settings_update` (`[spec: REQ-301]`). |
| `store/workspaceStore.ts` | **Extendido** | `[repo: clio/src/store/workspaceStore.ts:13]` — gestiona `selectedSheetPaths` (selección múltiple), `sortRulesByFolder`, `activeFilterId`, `savedFilters`, `filterResultSheets`, `quickSearchQuery`, y acciones `reorderFolderItems`, `moveSheetToFolder`, `setFolderSortRule`, `freezeSortAsManualOrder`, `applySmartFilter`, `saveSmartFilter`, `deleteSmartFilter` (`[spec: REQ-303]`–`[spec: REQ-309]`). |
| `store/glueStore.ts` | **Nuevo** | Justificación: `editorStore.ts` (`[repo: clio/src/store/editorStore.ts:16]`) modela una sola hoja activa; separar el estado multi-hoja de *Glue* (mapa por `relPath` con `document`, `error`, `isDirty`, `saveStatus`, `diskHash`, debounce individual y `visibleBatchCount`) evita acoplar complejidad al editor simple y garantiza aislamiento por archivo (`[spec: REQ-309]`–`[spec: REQ-314]`). |
| `components/shell/AppShell.tsx` + `ColumnResizeHandle.tsx` (nuevo) | **Extendido / Nuevo** | `[repo: clio/src/components/shell/AppShell.tsx:44]` — envuelve columnas con `DndContext` compartido (para arrastrar `.md` desde Lista hacia carpetas en Biblioteca) y añade `ColumnResizeHandle` nativo ligero por *pointer events* (`[spec: REQ-301]`, `[spec: REQ-304]`). |
| `components/shell/LibrarySidebar.tsx` + `SmartFilterModal.tsx` (nuevo) | **Extendido / Nuevo** | `[repo: clio/src/components/shell/LibrarySidebar.tsx:137]` — añade reordenamiento de subcarpetas (`@dnd-kit/sortable`), zonas *droppable* para mover `.md` a cualquier carpeta, sección interactiva de *Filtros Inteligentes* (crear/editar/borrar/activar) y acción *"Editar grupo en Glue"* (`[spec: REQ-303]`, `[spec: REQ-304]`, `[spec: REQ-307]`, `[spec: REQ-309]`). |
| `components/shell/SheetListPane.tsx` | **Extendido** | `[repo: clio/src/components/shell/SheetListPane.tsx:7]` — incorpora virtualización (`@tanstack/react-virtual`), barra de búsqueda rápida (`Escape` limpia), selector de seriación + *"Fijar como orden manual"*, selección múltiple (`Shift+Click` / `Ctrl/Cmd+Click`), botón *"Editar grupo en Glue"*, reordenamiento D&D + acciones accesibles (*Subir / Bajar / Mover a…*) (`[spec: REQ-302]`–`[spec: REQ-305]`, `[spec: REQ-308]`, `[spec: REQ-309]`). |
| `editor/GlueEditorStack.tsx` + `editor/GlueSheetEditor.tsx` | **Nuevos** | Justificación: no existe componente multi-hoja en el repositorio. Renderiza la pila progresiva de bloques `.md` (lote inicial + botón/observador *"Cargar más"*), divisores discretos por archivo, tarjetas de aviso no bloqueantes con botón *Reintentar* para fallos/*cloud placeholders*, coordinación de foco `↑/↓` entre instancias CM6 y disparo de *Split at Cursor* (`[spec: REQ-309]`–`[spec: REQ-314]`). |
| `components/shell/EditorStage.tsx` + `lib/shortcuts.ts` + `components/command/CommandPalette.tsx` | **Extendido** | `[repo: clio/src/components/shell/EditorStage.tsx:18]`, `[repo: clio/src/lib/shortcuts.ts:29]` — conmuta limpiamente entre `EditorCanvas` y `GlueEditorStack`, vincula `Ctrl/Cmd+Shift+S` (*Split at Cursor*) con `keyLetter()`, y añade comandos en `Ctrl+K` (`Editar grupo en Glue`, `Dividir archivo en el cursor`) (`[spec: REQ-309]`, `[spec: REQ-312]`). |

---

## 3. Interfaces y Contratos

Todos los comandos son versión `v1`, devuelven `Result<T, AppError>` y se registrarán en `docs/contracts/ipc.md` (Sección 2) y `clio/src-tauri/capabilities/default.json` durante la Fase 6. No se requieren nuevas variantes en `docs/error-taxonomy.md` (`[repo: clio/src-tauri/src/error.rs:24]` ya cubre todas las variantes necesarias).

### 3.1 Nuevos Comandos IPC (`v1`)

| Comando | Argumentos | Retorno (`Ok`) | Errores (`AppError`) | Capability | Ancla Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `folder_set_order` | `folder_rel_path: String, ordered_names: Vec<String>` | `WorkspaceSnapshot` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `allow-folder-set-order` | `[spec: REQ-303]`, `[spec: REQ-305]` |
| `fs_move_item` | `source_rel_path: String, target_folder_rel_path: String` | `MoveItemResult` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `allow-fs-move-item` | `[spec: REQ-304]` |
| `sort_rules_get` | *(ninguno)* | `WorkspaceSortRules` | `NotFound`, `Internal` | `allow-sort-rules-get` | `[spec: REQ-305]` |
| `sort_rule_set` | `folder_rel_path: String, rule: SortRuleKind` | `WorkspaceSortRules` | `NotFound`, `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `allow-sort-rule-set` | `[spec: REQ-305]` |
| `index_query_filter` | `query: SmartFilterQuery` | `Vec<SheetSummary>` | `NotFound`, `Internal` | `allow-index-query-filter` | `[spec: REQ-306]` |
| `filters_list` | *(ninguno)* | `SavedFiltersPayload` | `NotFound`, `Internal` | `allow-filters-list` | `[spec: REQ-307]` |
| `filters_save_all` | `filters: Vec<SavedSmartFilter>` | `SavedFiltersPayload` | `NotFound`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `allow-filters-save-all` | `[spec: REQ-307]` |
| `sheets_read_batch` | `rel_paths: Vec<String>` | `Vec<BatchSheetItem>` | `NotFound`, `Internal` | `allow-sheets-read-batch` | `[spec: REQ-309]`, `[spec: REQ-313]` |
| `sheet_split_at_offset` | `rel_path: String, markdown_before: String, markdown_after: String, expected_hash: String` | `SplitSheetResult` | `NotFound`, `InvalidPath`, `MalformedFrontmatter`, `CloudPlaceholder`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` | `allow-sheet-split-at-offset` | `[spec: REQ-312]` |

### 3.2 Tipos de Datos Nuevos (`[contrato: §3.2]`)

- `MoveItemResult { snapshot: WorkspaceSnapshot, new_rel_path: String, renamed_on_collision: bool }`
- `SortRuleKind = Manual | AlphaAsc | AlphaDesc | ModifiedDesc | WordCountDesc`
- `WorkspaceSortRules { rules: HashMap<String, SortRuleKind> }`
- `KeywordMatchMode = All | Any | None` (mapea `AND` / `OR` / `NOT`)
- `GoalFilterState = Any | Pending | Met`
- `SmartFilterQuery { keywords: Vec<String>, keyword_mode: KeywordMatchMode, text: Option<String>, status: Option<String>, goal_state: GoalFilterState, modified_within_days: Option<u32> }`
- `SavedSmartFilter { id: String, name: String, query: SmartFilterQuery }`
- `SavedFiltersPayload { filters: Vec<SavedSmartFilter>, recovered_from_corruption: bool }`
- `BatchSheetItem { rel_path: String, document: Option<SheetDocument>, error: Option<AppError> }`
- `SplitSheetResult { snapshot: WorkspaceSnapshot, original_save: SheetSaveResult, new_sheet_document: SheetDocument }`
- `PanelLayoutState` (extensión retrocompatible en `[repo: clio/src-tauri/src/models/settings.rs:41]`): añade `#[serde(default)] library_width: Option<u16>` y `#[serde(default)] sheet_list_width: Option<u16>`.

---

## 4. Modelo de Datos y Flujo de Estado

Alineado con [docs/contracts/state.md](../../contracts/state.md):

| Entidad | Fuente de Verdad | Persistencia | Proyección Frontend | Regla de Integridad |
| :--- | :--- | :--- | :--- | :--- |
| **Anchos de paneles** (`[spec: REQ-301]`) | `settings.json` por dispositivo (`app_config_dir`) | Atómica vía `SettingsStore` (`[repo: clio/src-tauri/src/services/settings_store.rs]`) | `useAppStore.layout` | Acotados a `library: 180..360px`, `sheetList: 220..420px`, preservando `>= 360px` para `EditorStage` en `1024px`. |
| **Orden manual de carpeta** (`[spec: REQ-303]`) | `<carpeta>/.order.json` (`Vec<String>`) | Atómica + `WriteFingerprintRegistry` | `useWorkspaceStore.snapshot` | Actualización optimista con reversión si `folder_set_order` retorna error. |
| **Seriación por carpeta** (`[spec: REQ-305]`) | `<workspace>/.clio/sort-rules.json` (`schema_version: 1`) | Atómica + recuperación silenciosa si falta o está corrupto | `useWorkspaceStore.sortRulesByFolder` | Por defecto `manual`; pulsar *"Fijar como orden manual"* invoca `folder_set_order` y restablece la carpeta a `manual`. |
| **Filtros personalizados** (`[spec: REQ-307]`) | `<workspace>/.clio/filters.json` (`schema_version: 1`) | Atómica + recuperación silenciosa (`recovered_from_corruption: true` para aviso discreto) | `useWorkspaceStore.savedFilters` | Nunca bloquea la apertura del workspace ante corrupción. |
| **Flujo Modo *Glue*** (`[spec: REQ-309]`–`[spec: REQ-314]`) | Archivos `.md` individuales en disco + borradores en vuelo por `relPath` | `sheet_save` individual por `relPath` modificado (`800 ms` debounce + *flush*) | `useGlueStore` (`orderedPaths`, `itemsByPath`, `visibleCount`) | `visibleCount` inicia en `12` bloques y crece progresivamente al desplazarse o pulsar *"Cargar más"*. Cada cambio externo (`fs://workspace-delta`) recarga solo los bloques limpios y dispara rescate no destructivo (`fs://conflict-resolved`) solo en bloques *dirty*. |

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED)

Cada tarea en Fase 6 arrancará demostrando el fallo **RED** antes de escribir código de producción:

| `REQ-*` | Tipo | Prueba nombrada | Evidencia RED esperada antes de implementar |
| :--- | :--- | :--- | :--- |
| `REQ-301` | `unit` (Rust + Vitest) | `settings_panel_widths_roundtrip_and_clamp` / `ColumnResizeHandle.test.tsx` | Campos `library_width`/`sheet_list_width` inexistentes en `PanelLayoutState` y divisor no renderizado. |
| `REQ-302` | `unit` (Vitest) | `SheetListPane.virtualization.test.tsx` | Con 600 hojas, el DOM actual monta los 600 nodos sin virtualización. |
| `REQ-303` | `integration` (Rust + Vitest) | `folder_set_order_persists_atomically_and_reorders_subfolders` / `dndReorder.test.tsx` | Método `set_folder_order` inexistente y sin rollback ante error. |
| `REQ-304` | `integration` (Rust + Vitest) | `move_sheet_renames_on_collision_and_updates_order_manifests` | Método `move_sheet` inexistente en `WorkspaceService`. |
| `REQ-305` | `integration` (Rust + Vitest) | `sort_rules_persist_per_folder_and_freeze_to_manual` / `SheetListPane.sort.test.tsx` | Servicio `sort_rules` y selector de seriación inexistentes. |
| `REQ-306` | `unit` (Rust) | `filter_engine_evaluates_and_or_not_status_goal_days_under_10ms_on_500_sheets` | Módulo `filter_engine.rs` inexistente. |
| `REQ-307` | `integration` (Rust + Vitest) | `filters_crud_persists_atomically_and_recovers_from_corrupt_json` / `SmartFilterModal.test.tsx` | Persistencia `.clio/filters.json` y UI de filtros personalizados inexistentes. |
| `REQ-308` | `unit` (Vitest) | `SheetListPane.quickSearch.test.tsx` | Campo de búsqueda rápida y limpieza con `Escape` inexistentes. |
| `REQ-309` | `integration` (Rust + Vitest) | `sheets_read_batch_returns_ordered_items` / `GlueEditorStack.activation.test.tsx` | Comando `sheets_read_batch` y `useGlueStore` inexistentes. |
| `REQ-310` | `unit` (Vitest) | `GlueEditorStack.navigationAndUndo.test.tsx` | Transferencia de foco `↑/↓` entre fronteras CM6 e historial aislado inexistentes. |
| `REQ-311` | `unit` (Vitest) | `glueStore.selectiveAutosave.test.tsx` | Guardado selectivo solo de hojas sucias en `useGlueStore` inexistente. |
| `REQ-312` | `integration` (Rust + Vitest) | `split_sheet_at_offset_derives_heading_or_fallback_and_inserts_in_order` / `splitSheet.test.tsx` | Método `split_sheet_at_offset` y atajo `Ctrl+Shift+S` inexistentes. |
| `REQ-313` | `integration` (Rust + Vitest) | `sheets_read_batch_isolates_cloud_placeholder_and_glue_renders_retry_card` | Tarjeta de aviso no bloqueante + botón *Reintentar* y carga progresiva inexistentes. |
| `REQ-314` | `unit` (Vitest) | `glueStore.externalDeltaAndConflict.test.tsx` | Reconciliación externa selectiva por archivo (recarga limpia vs conflicto no destructivo) en `useGlueStore` inexistente. |

---

## 6. Secuenciación, Dependencias y Retiro de `neo/`

Grafo acíclico de construcción (de abajo hacia arriba en cortes verticales verificables):

1. **Bloque Backend Core (`T-301` → `T-305`):**
   - `T-301`: Extensión retrocompatible de `PanelLayoutState` con anchos de columnas (`REQ-301`).
   - `T-302`: Escritura atómica de `.order.json` y comando `folder_set_order` (`REQ-303`).
   - `T-303`: Movimiento seguro entre carpetas `fs_move_item` con renombrado incremental ante colisión (`REQ-304`).
   - `T-304`: `filter_engine.rs` — evaluación `index_query_filter` (`< 10 ms` en 500 hojas), persistencia `.clio/filters.json` y `.clio/sort-rules.json` (`REQ-305`, `REQ-306`, `REQ-307`).
   - `T-305`: Lectura en lote no bloqueante `sheets_read_batch` y división atómica `sheet_split_at_offset` (`REQ-309`, `REQ-312`, `REQ-313`).
2. **Bloque Contrato IPC + Puente (`T-306`):**
   - Registro en `specta_builder()`, actualización de `capabilities/default.json`, regeneración de `clio/src/ipc/bindings.ts`, extensión de `clioBridge.ts` y actualización de `docs/contracts/ipc.md`.
3. **Bloque Frontend Paneles, D&D y Filtros (`T-307` → `T-311`):**
   - `T-307`: Columnas redimensionables con persistencia por dispositivo (`REQ-301`).
   - `T-308`: Lista virtualizada (500+ `.md`) + búsqueda rápida en `SheetListPane` (`REQ-302`, `REQ-308`).
   - `T-309`: Seriación persistente por carpeta + *"Fijar como orden manual"* (`REQ-305`).
   - `T-310`: Drag & Drop de reordenamiento de `.md`/subcarpetas y movimiento entre carpetas + respaldo accesible (`REQ-303`, `REQ-304`).
   - `T-311`: UI de Filtros Inteligentes en `LibrarySidebar` y `SmartFilterModal` (`REQ-306`, `REQ-307`).
4. **Bloque Frontend Modo *Glue* y *Split* (`T-312` → `T-315`):**
   - `T-312`: `useGlueStore` con carga progresiva, autoguardado selectivo por `.md` y manejo de deltas externos/conflictos (`REQ-309`, `REQ-311`, `REQ-313`, `REQ-314`).
   - `T-313`: `<GlueEditorStack />` + `<GlueSheetEditor />` con navegación `↑/↓` entre fronteras, historial independiente y tarjetas no bloqueantes con *Reintentar* (`REQ-309`, `REQ-310`, `REQ-313`).
   - `T-314`: Integración en `EditorStage`, botón *"Editar grupo en Glue"* (carpeta / filtro / selección múltiple) y atajo `Ctrl/Cmd+Shift+S` (*Split at Cursor*) + `Ctrl+K` (`REQ-309`, `REQ-312`).
   - `T-315`: Validación transversal Fase 7 (`cargo test`, `clippy`, `fmt`, `vitest`, `typecheck`, `build`, auditorías IPC/capabilities/unsafe/async/todos) y cierre Fase 8 (retiro del **Lote 3** de [docs/neo-retirement.md](../../neo-retirement.md): `neo/app/nav.js`, `tabs.js`, `menu.js`, `options.js`, `core.js` y sus tests legacy).

---

## 7. Riesgos y Decisiones Abiertas

| Riesgo / Decisión | Impacto | Responsable humano | Fecha límite |
| :--- | :--- | :--- | :--- |
| **Interacción de `@dnd-kit` con lista virtualizada (`@tanstack/react-virtual`):** El arrastre sobre elementos desmontados por virtualización puede perder el destino si no se usa `DragOverlay` y `SortableContext` con la lista completa de IDs. Mitigación: pasar siempre la lista completa de `rel_path` a `SortableContext` y renderizar el ítem arrastrado en `<DragOverlay />`. | Medio (UX de arrastre en carpetas grandes) | Arquitecto / Implementación | Antes de cerrar `T-310` |
| **Foco `↑/↓` entre instancias CM6 en Modo *Glue*:** Diferenciar correctamente cuándo el cursor ya está en la primera/última línea visual vs. línea lógica con *lineWrapping*. Mitigación: usar `EditorView.moveVertically` o comprobar si la posición del cursor no cambió tras el movimiento nativo antes de transferir foco al editor vecino. | Medio (sensación continua en *Glue*) | Arquitecto / Implementación | Antes de cerrar `T-313` |
| **Sin decisiones abiertas pendientes con el humano:** Todas las decisiones de alcance, conflictos, nombrado en *Split*, seriación por carpeta y *Glue* sobre filtros quedaron resueltas en Fase 3. | Nulo | Humano (cerrado) | Resuelto en Fase 3 |

---

## 8. Matriz de Trazabilidad Obligatoria

| `REQ-*` | `AC-*` | Sección del Plan | Test RED previsto | Tarea `T-NNN` |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-301` | `AC-301` | §2.1, §2.2, §3.2, §4 | `settings_panel_widths_roundtrip_and_clamp`, `ColumnResizeHandle.test.tsx` | `T-301`, `T-307` |
| `REQ-302` | `AC-302` | §2.2, §4 | `SheetListPane.virtualization.test.tsx` | `T-308` |
| `REQ-303` | `AC-303` | §2.1, §2.2, §3.1, §4 | `folder_set_order_persists_atomically_and_reorders_subfolders`, `dndReorder.test.tsx` | `T-302`, `T-306`, `T-310` |
| `REQ-304` | `AC-304` | §2.1, §2.2, §3.1, §3.2 | `move_sheet_renames_on_collision_and_updates_order_manifests`, `dndReorder.test.tsx` | `T-303`, `T-306`, `T-310` |
| `REQ-305` | `AC-305` | §2.1, §2.2, §3.1, §4 | `sort_rules_persist_per_folder_and_freeze_to_manual`, `SheetListPane.sort.test.tsx` | `T-304`, `T-306`, `T-309` |
| `REQ-306` | `AC-306` | §2.1, §2.2, §3.1, §3.2 | `filter_engine_evaluates_and_or_not_status_goal_days_under_10ms_on_500_sheets` | `T-304`, `T-306`, `T-311` |
| `REQ-307` | `AC-307` | §2.1, §2.2, §3.1, §4 | `filters_crud_persists_atomically_and_recovers_from_corrupt_json`, `SmartFilterModal.test.tsx` | `T-304`, `T-306`, `T-311` |
| `REQ-308` | `AC-308` | §2.2 | `SheetListPane.quickSearch.test.tsx` | `T-308` |
| `REQ-309` | `AC-309` | §2.1, §2.2, §3.1, §4 | `sheets_read_batch_returns_ordered_items`, `GlueEditorStack.activation.test.tsx` | `T-305`, `T-306`, `T-312`, `T-313`, `T-314` |
| `REQ-310` | `AC-310` | §2.2, §4 | `GlueEditorStack.navigationAndUndo.test.tsx` | `T-313` |
| `REQ-311` | `AC-311` | §2.2, §4 | `glueStore.selectiveAutosave.test.tsx` | `T-312` |
| `REQ-312` | `AC-312` | §2.1, §2.2, §3.1, §3.2 | `split_sheet_at_offset_derives_heading_or_fallback_and_inserts_in_order`, `splitSheet.test.tsx` | `T-305`, `T-306`, `T-314` |
| `REQ-313` | `AC-313` | §2.1, §2.2, §3.1, §4 | `sheets_read_batch_isolates_cloud_placeholder_and_glue_renders_retry_card` | `T-305`, `T-312`, `T-313` |
| `REQ-314` | `AC-314` | §2.2, §4 | `glueStore.externalDeltaAndConflict.test.tsx` | `T-312` |

---

## 9. Checklist de Salida de Fase 4

- [x] 100% de `REQ-*` (`REQ-301` a `REQ-314`) mapeados en el plan y en la matriz de trazabilidad.
- [x] 100% de rutas y APIs ancladas (`[repo]`, `[spec]` o `[contrato]`).
- [x] Cero código de implementación en el plan.
- [x] Decisiones abiertas revisadas y cerradas (sin bloqueantes humanos pendientes).
