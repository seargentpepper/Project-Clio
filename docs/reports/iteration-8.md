# Informe de Validación — Iteración 8 (Etapa 8: Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal)

> **Fecha:** 2026-12-03  
> **Etapa:** Etapa 8 — Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal (`REQ-801` a `REQ-808`, versión `v1.1.0-alpha.2`)  
> **Artefactos verificados:** [spec.md](../specs/etapa-8/spec.md) · [plan.md](../specs/etapa-8/plan.md) · [tasks.md](../specs/etapa-8/tasks.md) · [ipc.md](../contracts/ipc.md)  
> **Resultado global del Gate de Fase 7:** ✅ **APROBADO (0 fallos, 0 advertencias, 0 violaciones de auditoría)**

---

## 1. Resumen de Verificación Automatizada

| Verificación | Comando ejecutado | Resultado | Detalle |
| :--- | :--- | :--- | :--- |
| Formato Rust | `cargo fmt --manifest-path src-tauri/Cargo.toml --check` | ✅ PASS | Sin diferencias de formato |
| Lint estático Rust | `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings` | ✅ PASS | 0 advertencias ni errores |
| Pruebas Rust (unit + integración + specta) | `cargo test --manifest-path src-tauri/Cargo.toml` | ✅ PASS | **54/54** pruebas en verde (`settings_store_updates_recent_workspaces_and_clears_removed_last_workspace`, `workspace_service_mounts_multiple_roots_in_parallel_and_rejects_overlap`, `workspace_service_isolates_homonymous_files_and_keeps_disk_yaml_prefix_free`, `workspace_unmount_stops_only_target_watcher_and_keeps_siblings_active`, `specta_exports_stage8_commands_and_capabilities`) |
| TypeScript estricto | `npm run typecheck` | ✅ PASS | `tsc --noEmit` con 0 errores |
| Suite Frontend Vitest | `npm test` | ✅ PASS | **45/45** archivos, **68/68** pruebas en verde |
| Build de producción Vite | `npm run build` | ✅ PASS | `tsc -b && vite build` completado en `7.41s` (`1752` módulos) |

---

## 2. Auditorías Transversales (Fase 7)

| Auditoría | Regla (`stacks/tauri.md` / `AGENTS.md`) | Hallazgos | Estado |
| :--- | :--- | :--- | :--- |
| `check-unsafe` | Cero bloques `unsafe` no registrados en `src-tauri/src/` | 0 coincidencias | ✅ PASS |
| `check-commands-panic` | Cero `unwrap()`, `expect()` o `panic!()` en `src-tauri/src/commands/*.rs` | 0 coincidencias | ✅ PASS |
| `check-ipc-bridge` | Cero llamadas `invoke()` fuera de `src/bridge/` y `src/ipc/` | 0 coincidencias | ✅ PASS |
| `check-todos` | Cero `TODO`/`FIXME` huérfanos en código de producción | 0 coincidencias (sensible a mayúsculas) | ✅ PASS |
| `check-capabilities` | Coincidencia 1:1 entre `specta_builder()` en `lib.rs`, `build.rs`, `capabilities/default.json` y `docs/contracts/ipc.md` | **45** comandos `v1` (incluidos `workspace_mount_folder`, `workspace_unmount_folder` y `workspace_list_mounted`) y **4** eventos tipados | ✅ PASS |
| `check-async-blocking` | Todo I/O y parsing ejecutado dentro de `tokio::task::spawn_blocking` | 45/45 comandos `async fn` delegados a `spawn_blocking` | ✅ PASS |

---

## 3. Trazabilidad de Requisitos (`REQ-801`–`REQ-808`) y Tareas (`T-801`–`T-809`)

| Requisito | Tareas | Evidencia de código y pruebas | Estado |
| :--- | :--- | :--- | :--- |
| `REQ-801` Acceso a Estantería orientado al lado izquierdo | `T-802` | `titlebar-left-controls` en [TitleBar.tsx](../../src/components/shell/TitleBar.tsx), `sidebar-bookshelf-btn` en [LibrarySidebar.tsx](../../src/components/shell/LibrarySidebar.tsx), `empty-state-bookshelf-btn` en [EditorStage.tsx](../../src/components/shell/EditorStage.tsx); test `titlebar_and_sidebar_place_bookshelf_on_left_and_keep_accessible_when_collapsed` | ✅ |
| `REQ-802` Redacción clara y secciones *En esta sesión* / *Recientes* en Estantería | `T-803`, `T-807` | Subtítulo explicativo y botones localizados (*Añadir a esta sesión*, *Abrir en solitario*, *Soltar de la sesión*, *Quitar del historial*) en [BookshelfOverlay.tsx](../../src/components/bookshelf/BookshelfOverlay.tsx) e [i18n/index.ts](../../src/i18n/index.ts); test `bookshelf_renders_explanatory_copy_session_vs_recent_groups_and_localized_actions` | ✅ |
| `REQ-803` Montaje paralelo de múltiples directorios sin duplicación ni solapamiento | `T-804`, `T-805`, `T-806`, `T-807` | `MountedRootState`, `mount_folder` en [workspace_service.rs](../../src-tauri/src/services/workspace_service.rs), IPC `workspace_mount_folder`/`workspace_list_mounted` en [commands/workspace.rs](../../src-tauri/src/commands/workspace.rs), `MountedRootSection` en [LibrarySidebar.tsx](../../src/components/shell/LibrarySidebar.tsx); tests `workspace_service_mounts_multiple_roots_in_parallel_and_rejects_overlap` y `ui_mounts_two_directories_simultaneously_in_left_sidebar` | ✅ |
| `REQ-804` Arranque de sesión limpio por privacidad con recientes listos en Estantería | `T-801` | Removida auto-restauración de `hydrateFromBootstrap` en [appStore.ts](../../src/store/appStore.ts); test `app_bootstrap_starts_clean_without_auto_mounting_last_workspace` | ✅ |
| `REQ-805` Liberación individual (**Soltar de la sesión**) y detención aislada de watcher | `T-805`, `T-806`, `T-807` | `WorkspaceWatcher::unwatch_root` en [workspace_watcher.rs](../../src-tauri/src/services/workspace_watcher.rs), `workspace_unmount_folder` en [commands/workspace.rs](../../src-tauri/src/commands/workspace.rs), `unmount-root-btn-*` en [LibrarySidebar.tsx](../../src/components/shell/LibrarySidebar.tsx); test `workspace_unmount_stops_only_target_watcher_and_keeps_siblings_active` | ✅ |
| `REQ-806` Protocolo atómico de *flush* antes de soltar y conservación intacta de `.md` / YAML | `T-806` | Flush obligatorio en `unmountFolder` sobre editor principal, vista dividida (`workbenchViewStore`) y Modo Pegado (`glueStore`) con cancelación si falla el guardado en [workspaceStore.ts](../../src/store/workspaceStore.ts); test `unmount_flushes_pending_edits_and_aborts_if_save_fails_preserving_yaml_on_disk` | ✅ |
| `REQ-807` Quitar del historial de Estantería sin borrar archivos del disco | `T-801`, `T-803` | `SettingsPatch.recent_workspaces` en [models/settings.rs](../../src-tauri/src/models/settings.rs) + [settings_store.rs](../../src-tauri/src/services/settings_store.rs), `removeRecentWorkspace` en [appStore.ts](../../src/store/appStore.ts) y guardia para raíces montadas en [BookshelfOverlay.tsx](../../src/components/bookshelf/BookshelfOverlay.tsx); tests `settings_store_updates_recent_workspaces_and_clears_removed_last_workspace` y `bookshelf_removes_recent_entry_without_deleting_files_and_guards_mounted_roots` | ✅ |
| `REQ-808` Vista «Todas las hojas» unificada con insignias de origen y aislamiento de homónimos | `T-804`, `T-808` | Protocolo de rutas calificadas `root::<id>::<inner>` en [path_guard.rs](../../src-tauri/src/services/path_guard.rs) sin escritura de prefijos en disco; insignias `<Raíz>` / `<Raíz / subcarpeta>` en [workspaceStore.ts](../../src/store/workspaceStore.ts), [SheetListPane.tsx](../../src/components/shell/SheetListPane.tsx) y [CorkboardView.tsx](../../src/components/corkboard/CorkboardView.tsx); tests `workspace_service_isolates_homonymous_files_and_keeps_disk_yaml_prefix_free` y `unified_all_sheets_view_isolates_homonymous_files_and_shows_root_origin_badges` | ✅ |

---

## 4. Cierre de Deuda Técnica (Fase 8)

Deuda liquidada en [debt-register.md](../debt-register.md):
- `DEBT-012` (`GAP-09`, `GAP-10`) → `PAGADA (Iteración 8)`
