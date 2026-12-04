# Informe de Validación — Iteración 7 (Etapa 7: Estabilización Crítica)

> **Fecha:** 2026-12-03  
> **Etapa:** Etapa 7 — Estabilización Crítica (`REQ-701` a `REQ-708`, versión `v1.1.0-alpha.1`)  
> **Artefactos verificados:** [spec.md](../specs/etapa-7/spec.md) · [plan.md](../specs/etapa-7/plan.md) · [tasks.md](../specs/etapa-7/tasks.md) · [ipc.md](../contracts/ipc.md)  
> **Resultado global del Gate de Fase 7:** ✅ **APROBADO (0 fallos, 0 advertencias, 0 violaciones de auditoría)**

---

## 1. Resumen de Verificación Automatizada

| Verificación | Comando ejecutado | Resultado | Detalle |
| :--- | :--- | :--- | :--- |
| Formato Rust | `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | ✅ PASS | Sin diferencias de formato |
| Lint estático Rust | `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | ✅ PASS | 0 advertencias ni errores |
| Pruebas Rust (unit + integración + specta) | `cargo test --manifest-path src-tauri/Cargo.toml` | ✅ PASS | **49/49** pruebas en verde (`export::tests::export_request_json_deserializes_all_ts_style_and_paper_enum_variants`, `backup_service`, `settings_store`, `workspace_watcher`, `workspace_service`, `specta_exports_stage7_commands_and_capabilities`) |
| TypeScript estricto | `npm run typecheck` | ✅ PASS | `tsc --noEmit` con 0 errores |
| Suite Frontend Vitest | `npm test` | ✅ PASS | **44/44** archivos, **59/59** pruebas en verde |
| Build de producción Vite | `npm run build` | ✅ PASS | `tsc -b && vite build` completado en `7.29s` (`1752` módulos) |

---

## 2. Auditorías Transversales (Fase 7)

| Auditoría | Regla (`stacks/tauri.md` / `AGENTS.md`) | Hallazgos | Estado |
| :--- | :--- | :--- | :--- |
| `check-unsafe` | Cero bloques `unsafe` no registrados en `src-tauri/src/` | 0 coincidencias | ✅ PASS |
| `check-commands-panic` | Cero `unwrap()`, `expect()` o `panic!()` en `src-tauri/src/commands/*.rs` | 0 coincidencias | ✅ PASS |
| `check-ipc-bridge` | Cero llamadas `invoke()` fuera de `src/bridge/` y `src/ipc/` | 0 coincidencias | ✅ PASS |
| `check-todos` | Cero `TODO`/`FIXME` huérfanos en código de producción | 0 coincidencias (sensible a mayúsculas) | ✅ PASS |
| `check-capabilities` | Coincidencia 1:1 entre `specta_builder()` en `lib.rs`, `build.rs`, `capabilities/default.json` y `docs/contracts/ipc.md` | **42** comandos `v1` (incluido `workspace_load_folder` / `allow-workspace-load-folder`) y **4** eventos tipados | ✅ PASS |
| `check-async-blocking` | Todo I/O y parsing ejecutado dentro de `tokio::task::spawn_blocking` | 42/42 comandos `async fn` delegados a `spawn_blocking` | ✅ PASS |

---

## 3. Trazabilidad de Requisitos (`REQ-701`–`REQ-708`) y Tareas (`T-701`–`T-710`)

| Requisito | Tareas | Evidencia de código y pruebas | Estado |
| :--- | :--- | :--- | :--- |
| `REQ-701` Clic único sobre botones e íconos SVG sin arrastre ni maximizado accidental | `T-701` | `isInteractiveTarget` usa `Element` en [TitleBar.tsx](../../src/components/shell/TitleBar.tsx); test `titlebar_single_click_on_nested_svg_triggers_action_without_drag_or_maximize` | ✅ |
| `REQ-702` Previsualización y exportación reales de todos los formatos y manejo defensivo de errores | `T-702`, `T-703` | `#[serde(rename = "...")]` en [models/export.rs](../../src-tauri/src/models/export.rs), `formatExportIpcError` + `try/catch` en [exportStore.ts](../../src/store/exportStore.ts); tests `export_request_json_deserializes_all_ts_style_and_paper_enum_variants` y `export_store_surfaces_plain_string_ipc_errors_instead_of_infinite_loading` | ✅ |
| `REQ-703` Etiqueta «Markdown limpio» con explicación clara | `T-703` | [QuickExportPopover.tsx](../../src/components/export/QuickExportPopover.tsx), [i18n/index.ts](../../src/i18n/index.ts); test `quick_export_displays_clean_markdown_label_and_purpose_note` | ✅ |
| `REQ-704` Escaneo ligero inicial, carga perezosa padre → hijo, árbol colapsado y filtro de carpetas vacías | `T-707`, `T-708` | `FolderNode.loaded`, `scan_root_light` y `workspace_load_folder` en [workspace_service.rs](../../src-tauri/src/services/workspace_service.rs) + [commands/workspace.rs](../../src-tauri/src/commands/workspace.rs); `useState(false)` y `toggle-hide-empty-folders-btn` en [LibrarySidebar.tsx](../../src/components/shell/LibrarySidebar.tsx); tests Rust y `library_sidebar_starts_collapsed_filters_empty_folders_and_loads_on_click` | ✅ |
| `REQ-705` Respaldo `.zip` en streaming a disco, allowlist estricta, filtrado de binarios en watcher e índice incremental | `T-704`, `T-706` | `BufReader` + `std::io::copy` directo a `NamedTempFile` (`MAX_BACKUP_IMAGE_BYTES = 15 MiB`) en [backup_service.rs](../../src-tauri/src/services/backup_service.rs); `is_watched_project_path` en [workspace_watcher.rs](../../src-tauri/src/services/workspace_watcher.rs); mutación incremental en [workspace_service.rs](../../src-tauri/src/services/workspace_service.rs) | ✅ |
| `REQ-706` Política segura *opt-in* de respaldo diario con aviso discreto no bloqueante | `T-705` | `backup_enabled_workspaces` en [models/settings.rs](../../src-tauri/src/models/settings.rs), [settings_store.rs](../../src-tauri/src/services/settings_store.rs), [appStore.ts](../../src/store/appStore.ts) y `maybeRunOptInDailyBackup` en [workspaceStore.ts](../../src/store/workspaceStore.ts); test `open_workspace_skips_auto_backup_on_unregistered_folder_and_offers_opt_in_toast` | ✅ |
| `REQ-707` Vista directa por defecto, conmutador *«Incluir subcarpetas»* e insignia de origen en Lista y Tablero | `T-709` | `getVisibleSheets`, `getOriginSubfolderLabel` e `includeSubfolders` en [workspaceStore.ts](../../src/store/workspaceStore.ts), [SheetListPane.tsx](../../src/components/shell/SheetListPane.tsx) y [CorkboardView.tsx](../../src/components/corkboard/CorkboardView.tsx); tests de escenario 6 directas + 36 subcarpetas = 42 | ✅ |
| `REQ-708` Conteo dual (`directas / totales`) en carpetas con hijos y actualización incremental | `T-707`, `T-708`, `T-709` | `folder-counter-*` en [LibrarySidebar.tsx](../../src/components/shell/LibrarySidebar.tsx) y actualización incremental en [workspace_service.rs](../../src-tauri/src/services/workspace_service.rs); test `library_sidebar_renders_direct_and_total_counts_and_updates_incrementally` | ✅ |

---

## 4. Cierre de Deuda Técnica (Fase 8)

Deudas liquidadas en [debt-register.md](../debt-register.md):
- `DEBT-003` (`GAP-01`) → `PAGADA (Iteración 7)`
- `DEBT-004` (`GAP-02`) → `PAGADA (Iteración 7)`
- `DEBT-005` (`GAP-08`) → `PAGADA (Iteración 7)`
- `DEBT-006` (`GAP-07`) → `PAGADA (Iteración 7)`
