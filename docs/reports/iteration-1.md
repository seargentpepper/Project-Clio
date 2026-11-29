# Informe de Validación — Iteración 1 (Etapa 1)

- **Fecha:** 2026-11-29
- **Spec auditada:** [docs/specs/etapa-1/spec.md](../specs/etapa-1/spec.md)
- **Plan auditado:** [docs/specs/etapa-1/plan.md](../specs/etapa-1/plan.md)
- **Tareas ejecutadas:** [docs/specs/etapa-1/tasks.md](../specs/etapa-1/tasks.md) (`T-101` → `T-115` bajo ciclo estricto `RED → GREEN → REFACTOR`)

---

## 1. Auditoría Requisito por Requisito (Fase 7.1)

| REQ | Criterio de aceptación (`spec.md`) | Test / Evidencia | Estado | Observaciones |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-101` | `AC-101`: Apertura verificada de directorio real con subcarpetas anidadas, población completa del árbol y `0` escrituras/archivos ocultos nuevos. | `services::workspace_service::tests::workspace_open_scans_nested_tree_without_modifying_any_file` + `e2e/stage1-workspace.spec.ts` | ✅ | Bytes originales y `mtime` intactos; cero `.order.json` creados. |
| `REQ-102` | `AC-102`: Escaneo e indexación de 200 `.md` en 40 subcarpetas `< 300 ms` sin bloqueo del hilo UI ni archivos de base de datos en disco. | `services::workspace_service::tests::workspace_open_indexes_200_nested_markdown_files_under_300ms` | ✅ | ~60 ms en perfil debug (`DashMap` puro en memoria; 0 `.sqlite`/`.db`). |
| `REQ-103` | `AC-103`: Extracción fiel de título, extracto, palabras y YAML en `.md` con y sin cabecera sin modificar bytes en disco. | `services::markdown_parser::tests::markdown_parser_extracts_title_excerpt_words_and_yaml_non_invasively` | ✅ | `pulldown-cmark` + `unicode-segmentation` + `serde_yml`. |
| `REQ-104` | `AC-104`: Tolerancia a YAML malformado sin perder bytes originales y señalización discreta en UI. | `services::markdown_parser::tests::markdown_parser_handles_malformed_yaml_without_corrupting_file` | ✅ | `frontmatter_malformed = true` + aviso discreto en `EditorStage` y `SheetListPane`. |
| `REQ-105` | `AC-105`: Exclusión de `.git`, `.clio`, `node_modules`, `.stfolder`, `.DS_Store`, `desktop.ini`, `Thumbs.db`, `.tmp`, `.syncthing.*.tmp`. | `services::ignore_rules::tests::ignore_rules_excludes_hidden_system_and_sync_temp_artifacts` | ✅ | Aplicado tanto en escaneo como en `WorkspaceWatcher`. |
| `REQ-106` | `AC-106`: Detección sin `unsafe` de archivos virtuales en la nube (OneDrive/Google Drive/iCloud) sin bloquear escaneo ni disparar descarga. | `services::cloud_guard::tests::cloud_guard_marks_placeholder_without_blocking_scan` + `sheet_read_preview_returns_clean_body_and_detects_cloud_placeholder` | ✅ | `0 unsafe`; usa `MetadataExt` seguro + `CloudDetector` inyectable. |
| `REQ-107` | `AC-107`: Detección en `< 500 ms` de creación, edición, renombrado y borrado externos + supresión de `.tmp`/`.syncthing.*.tmp`. | `services::workspace_watcher::tests::workspace_watcher_detects_external_create_modify_rename_delete_under_500ms` | ✅ | `notify-debouncer-full` (`120 ms`) + evento tipado `WorkspaceDeltaEvent`. |
| `REQ-108` | `AC-108`: Creación atómica de carpetas y hojas `.md`, rechazo de traversal y supresión de eco propio por `sha256`. | `fs_create_folder_validates_path_and_registers_fingerprint` + `fs_create_sheet_writes_atomically_validates_path_and_suppresses_echo` | ✅ | `NamedTempFile` + `sync_all` + `persist_noclobber` + `WriteFingerprintRegistry`. |
| `REQ-109` | `AC-109`: Renombrado seguro en disco e índice y rechazo de colisiones (`IO_ALREADY_EXISTS`) o traversal (`SECURITY_INVALID_PATH`). | `services::workspace_service::tests::fs_rename_item_renames_safely_and_rejects_collisions_or_traversal` | ✅ | Preserva ambos archivos intactos ante colisión. |
| `REQ-110` | `AC-110`: Eliminación exclusivamente vía Papelera del SO y preservación íntegra en disco ante fallo (`IO_TRASH_FAILED`). | `services::workspace_service::tests::fs_trash_item_moves_to_trash_and_preserves_file_on_trash_failure` | ✅ | `TrashProvider` (`trash::delete`); jamás borrado permanente silencioso. |
| `REQ-111` | `AC-111`: Orden natural (`cap-1`, `cap-2`, `cap-10`) y respeto solo lectura a `.order.json` existente sin crearlo. | `services::order_resolver::tests::order_resolver_respects_order_json_and_uses_natural_sort_without_creating_files` | ✅ | Aplicado a subcarpetas y hojas por directorio. |
| `REQ-112` | `AC-112`: Lectura limpia en `EditorStage`, métricas reales en `InspectorDrawer`, reapertura automática y recuperación silenciosa si ruta desaparece. | `src/__tests__/workspace-ui.test.tsx` + `e2e/stage1-workspace.spec.ts` | ✅ | `workspaceStore.ts` + `@tauri-apps/plugin-dialog` encapsulado en `clioBridge.ts`. |

---

## 2. Suite Técnica Completa (Fase 7.2)

- [x] `cargo test --manifest-path clio/src-tauri/Cargo.toml`: **17 passed; 0 failed** (lib + bin + doc-tests).
- [x] `cargo clippy --manifest-path clio/src-tauri/Cargo.toml --all-targets -- -D warnings`: **0 advertencias / 0 errores**.
- [x] `cargo fmt --manifest-path clio/src-tauri/Cargo.toml --check`: **0 diferencias**.
- [x] `cargo build --manifest-path clio/src-tauri/Cargo.toml --release`: **compilado sin errores** (`WindowsAttributes::new_without_app_manifest()` resuelve manifiesto Common Controls v6 para bin y tests).
- [x] Tests de frontend (`vitest@5.1.2`) y `tsc -b`: **10 suites / 12 tests en verde, 0 errores TS**.
- [x] Tests E2E (`playwright` sobre Chrome local contra bundle de producción): **3 passed** (`stage0-shell.spec.ts` + `stage1-workspace.spec.ts` en `1024×640` y `1440×900`).
- [x] `npm --prefix clio audit`: **0 vulnerabilidades** (`found 0 vulnerabilities`).

---

## 3. Auditorías Transversales Tauri + Auto-Auditoría `UI-Skills` (Fase 7.3)

| Auditoría | Resultado | Evidencia |
| :--- | :--- | :--- |
| **Contratos IPC (`docs/contracts/ipc.md`)** | ✅ Pasa | Los 8 comandos activos (`app_bootstrap`, `settings_update`, `workspace_open`, `fs_create_folder`, `fs_create_sheet`, `fs_rename_item`, `fs_trash_item`, `sheet_read_preview`) y el evento `WorkspaceDeltaEvent` coinciden 1:1 con `lib.rs` y `build.rs`. |
| **Capabilities (`capabilities/default.json`)** | ✅ Pasa | `dialog:allow-open` y los 8 permisos `allow-*` declarados explícitamente sin wildcards. |
| **Paridad de tipos (`tauri-specta`)** | ✅ Pasa | `clio/src/ipc/bindings.ts` autogenerado y validado con `tsc -b`. |
| **Frontera Frontend (`clioBridge.ts`)** | ✅ Pasa | `0` importaciones de `@tauri-apps/*` fuera de `clio/src/bridge/` y `clio/src/ipc/`. |
| **Registro `unsafe` (`docs/unsafe-register.md`)** | ✅ Pasa | `0` bloques `unsafe` en `clio/src-tauri/src/`. |
| **Bloqueos en `async` y `unwrap` en comandos** | ✅ Pasa | `0` llamadas a `unwrap`, `expect` o `panic!` en `commands/`. Todo I/O de disco aislado en `spawn_blocking`. |
| **Deuda / `TODO` (`docs/debt-register.md`)** | ✅ Pasa | `0` comentarios `TODO`/`FIXME` en código fuente. |
| **UI-Skills Fase 5 (Anti-Slop Gate)** | ✅ Pasa | Quiet Chrome puro, sin `window.prompt`, sin emojis, `tabular-nums` sin giro, cero overflow horizontal en `1024×640` y `1440×900`. |

---

## 4. Gate de Cierre y Retiro de `neo/` (Fase 7.4 + Fase 8)

- [x] Tabla de auditoría con 12/12 requisitos de Etapa 1 en ✅ (0 ❌, 0 ⚠️ nuevos).
- [x] Suite técnica y auditorías transversales aprobadas.
- [x] **Lote 1** de [docs/neo-retirement.md](../neo-retirement.md) ejecutado (`icloud.test.js`, `power-loss.test.js`, `library-folder.test.js`, `library-move.test.js`) y verificado re-ejecutando `cargo test` + `vitest` + `playwright` en verde tras el borrado.
