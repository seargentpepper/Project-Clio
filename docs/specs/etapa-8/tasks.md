# Desglose de Tareas — Etapa 8: Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal

> **Estado:** ✅ Completada (Iteración 8 — Tareas `T-801` a `T-809` verificadas; Gate Fase 7 en [iteration-8.md](../../reports/iteration-8.md)).
> **Regla de granularidad (Fase 5.2):** Cada tarea entrega valor verificable de forma independiente (<= 3 aserciones por tarea) y cita textualmente su criterio de aceptación desde [`docs/specs/etapa-8/spec.md`](spec.md).
> **Regla estricta Rust (`AGENTS.md §4`):** Toda ejecución de pruebas Rust usa siempre `cargo test --manifest-path src-tauri/Cargo.toml`.

---

## Resumen de Ejecución (Iteración 8)

| Tarea | Requisitos (`REQ-*`) | Estado |
| :--- | :--- | :--- |
| `T-801` | `REQ-804`, `REQ-807` | ✅ Completada (`RED → GREEN`, Rust + Vitest) |
| `T-802` | `REQ-801` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-803` | `REQ-802`, `REQ-807` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-804` | `REQ-803`, `REQ-808` | ✅ Completada (`RED → GREEN`, Rust) |
| `T-805` | `REQ-803`, `REQ-805` | ✅ Completada (`RED → GREEN`, Rust + `tauri-specta` + `clioBridge.ts`) |
| `T-806` | `REQ-803`, `REQ-805`, `REQ-806` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-807` | `REQ-802`, `REQ-803`, `REQ-805` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-808` | `REQ-808` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-809` | `REQ-801`–`REQ-808` | ✅ Completada (Gate Fase 7: 54/54 Rust, 68/68 Vitest, 6/6 auditorías) |

---

## T-801 — Arranque limpio de sesión por privacidad y gestión persistente de recientes en `SettingsPatch`
- **Requirement anchors:** `REQ-804`, `REQ-807`
- **Slice type:** `vertical` — *Justificación:* Garantiza que la aplicación arranque sin montar ni leer carpetas automáticamente del disco, mientras permite añadir y retirar rutas de `recent_workspaces` en `settings.json` sin borrar archivos.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml` y `npx vitest run src/__tests__/multiRootSession.test.tsx`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Al reiniciar la aplicación tras cualquier sesión, ningún directorio queda montado ni explorado automáticamente al arrancar, mientras la Estantería conserva los accesos recientes listos para añadir en un clic." (`AC-804`)
  > "Quitar una entrada del historial elimina la tarjeta de la Estantería tras recargar la aplicación y deja `100 %` intactos los archivos originales en disco." (`AC-807`)
- **Files affected:**
  - `src-tauri/src/models/settings.rs` (`[repo: src-tauri/src/models/settings.rs:190-210]`)
  - `src-tauri/src/services/settings_store.rs` (`[repo: src-tauri/src/services/settings_store.rs:97-155]`)
  - `src/ipc/bindings.ts` (`[repo: src/ipc/bindings.ts:411]`, regenerado vía `tauri-specta`)
  - `src/bridge/clioBridge.ts` (`[repo: src/bridge/clioBridge.ts:490-520]`)
  - `src/store/appStore.ts` (`[repo: src/store/appStore.ts:142-173,440-445]`)
  - `src/__tests__/multiRootSession.test.tsx` (`[contrato: docs/specs/etapa-8/plan.md §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (extensión retrocompatible `#[serde(default)] recent_workspaces: Option<Vec<String>>` en `SettingsPatch`, `[contrato: docs/specs/etapa-8/plan.md §3.1]`) · ¿Requiere `spawn_blocking`? `ya implementado en commands/app.rs` · ¿Actualiza capability? `no`

---

## T-802 — Orientar el acceso a la Estantería al lado izquierdo y al estado vacío inicial
- **Requirement anchors:** `REQ-801`
- **Slice type:** `vertical` — *Justificación:* Coloca `titlebar-bookshelf-btn` en el bloque izquierdo de `TitleBar`, elimina su botón del extremo derecho y ofrece acceso paralelo en `LibrarySidebar` y `EditorStage` vacío.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/BookshelfAndZoom.test.tsx`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "El acceso visual a la Estantería se renderiza en la región izquierda de la ventana y su botón en el extremo derecho queda eliminado." (`AC-801`)
- **Files affected:**
  - `src/components/shell/TitleBar.tsx` (`[repo: src/components/shell/TitleBar.tsx:103-180,214-223]`)
  - `src/components/shell/LibrarySidebar.tsx` (`[repo: src/components/shell/LibrarySidebar.tsx:321-368]`)
  - `src/components/shell/EditorStage.tsx` (`[repo: src/components/shell/EditorStage.tsx:44-78]`)
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:14-105]`)
  - `src/__tests__/BookshelfAndZoom.test.tsx` (`[repo: src/__tests__/BookshelfAndZoom.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-803 — Redacción explicativa, secciones En sesión / Recientes y quitar del historial en Estantería
- **Requirement anchors:** `REQ-802`, `REQ-807`
- **Slice type:** `vertical` — *Justificación:* Hace comprensible de inmediato qué es la Estantería y cada acción (*Añadir a esta sesión*, *Abrir en solitario*, *Soltar de la sesión*, *Quitar del historial*) sin borrar jamás archivos del disco.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/BookshelfAndZoom.test.tsx`
- **Dependencies:** `T-801`, `T-802`
- **Acceptance criteria (textual de `spec.md`):**
  > "Toda tarjeta, estado y botón dentro de la Estantería muestra textos localizados en el idioma activo y describe explícitamente si la acción añade a la sesión actual o reemplaza la sesión." (`AC-802`)
  > "Quitar una entrada del historial elimina la tarjeta de la Estantería tras recargar la aplicación y deja `100 %` intactos los archivos originales en disco." (`AC-807`)
- **Files affected:**
  - `src/components/bookshelf/BookshelfOverlay.tsx` (`[repo: src/components/bookshelf/BookshelfOverlay.tsx:14-200]`)
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:14-105]`)
  - `src/__tests__/BookshelfAndZoom.test.tsx` (`[repo: src/__tests__/BookshelfAndZoom.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `appStore.removeRecentWorkspace` de `T-801`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-804 — Motor multi-raíz en `WorkspaceService` y protocolo de rutas calificadas `root::<id>::<rel>`
- **Requirement anchors:** `REQ-803`, `REQ-808`
- **Slice type:** `horizontal` — *Justificación:* Habilita montaje simultáneo de múltiples raíces en Rust con detección de duplicados/solapamientos, aislamiento total de índices y direccionamiento inequívoco para archivos homónimos sin escribir prefijos en disco.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Al menos 2 directorios distintos del sistema de archivos coexisten simultáneamente en el panel lateral izquierdo con edición, guardado y actualización de metadatos independientes por raíz." (`AC-803`)
  > "Con dos directorios montados en paralelo, «Todas las hojas» muestra las hojas cargadas de ambas raíces con etiqueta identificativa de origen y sin sobrescribir archivos homónimos al editar." (`AC-808`)
- **Files affected:**
  - `src-tauri/src/models/workspace.rs` (`[repo: src-tauri/src/models/workspace.rs:80-125]`)
  - `src-tauri/src/services/path_guard.rs` (`[repo: src-tauri/src/services/path_guard.rs:46-120]`)
  - `src-tauri/src/services/workspace_service.rs` (`[repo: src-tauri/src/services/workspace_service.rs:74-260]`)
  - `src-tauri/src/services/export/mod.rs` (`[repo: src-tauri/src/services/export/mod.rs:36-85,235-250]`)
  - `src-tauri/src/services/export/assembler.rs` (`[repo: src-tauri/src/services/export/mod.rs:18]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (expone DTOs y métodos de servicio para `T-805`) · ¿Requiere `spawn_blocking`? `invocado dentro de spawn_blocking` · ¿Actualiza capability? `no`

---

## T-805 — `WorkspaceWatcher` por raíz, comandos IPC `workspace_mount/unmount/list` y puente TS
- **Requirement anchors:** `REQ-803`, `REQ-805`
- **Slice type:** `vertical` — *Justificación:* Gestiona vigilancia filtrada independiente por cada `root_id`, detiene únicamente el watcher soltado y expone los 3 comandos IPC `v1` tipados hasta `clioBridge.ts`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** `T-804`
- **Acceptance criteria (textual de `spec.md`):**
  > "Al menos 2 directorios distintos del sistema de archivos coexisten simultáneamente en el panel lateral izquierdo con edición, guardado y actualización de metadatos independientes por raíz." (`AC-803`)
  > "Soltar una raíz entre múltiples montadas la retira del árbol izquierdo, detiene su escucha de eventos del sistema de archivos y deja las demás raíces operativas." (`AC-805`)
- **Files affected:**
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25-95]`, `[contrato: docs/specs/etapa-8/plan.md §3.3]`)
  - `src-tauri/src/services/workspace_watcher.rs` (`[repo: src-tauri/src/services/workspace_watcher.rs:31-140]`)
  - `src-tauri/src/commands/workspace.rs` (`[repo: src-tauri/src/commands/workspace.rs:20-65]`)
  - `src-tauri/src/lib.rs` (`[repo: src-tauri/src/lib.rs:18-75]`)
  - `src-tauri/build.rs` (`[repo: src-tauri/build.rs:8-52]`)
  - `src-tauri/capabilities/default.json` (`[repo: src-tauri/capabilities/default.json:16-58]`)
  - `src/ipc/bindings.ts` (`[repo: src/ipc/bindings.ts]`, regenerado vía `tauri-specta`)
  - `src/bridge/clioBridge.ts` (`[repo: src/bridge/clioBridge.ts:220-555]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`workspace_mount_folder`, `workspace_unmount_folder`, `workspace_list_mounted` `v1`) · ¿Requiere `spawn_blocking`? `sí (escaneo, montaje y liberación en disco)` · ¿Actualiza capability? `sí (allow-workspace-mount-folder, allow-workspace-unmount-folder, allow-workspace-list-mounted)`

---

## T-806 — Orquestación multi-raíz en `workspaceStore` y protocolo de *flush* seguro al soltar
- **Requirement anchors:** `REQ-803`, `REQ-805`, `REQ-806`
- **Slice type:** `vertical` — *Justificación:* Integra `mountedRoots`, `mountFolder` (con detección de duplicado/solapamiento), `unmountFolder` (con *flush* atómico de editores y cancelación segura si falla), y actualización por `root_id` ante deltas externos.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/multiRootSession.test.tsx`
- **Dependencies:** `T-801`, `T-805`
- **Acceptance criteria (textual de `spec.md`):**
  > "Soltar una raíz entre múltiples montadas la retira del árbol izquierdo, detiene su escucha de eventos del sistema de archivos y deja las demás raíces operativas." (`AC-805`)
  > "Soltar un directorio tras editar una hoja nunca descarta texto pendiente y preserva byte a byte en disco las cabeceras YAML y metadatos escritos durante la sesión." (`AC-806`)
- **Files affected:**
  - `src/store/workspaceStore.ts` (`[repo: src/store/workspaceStore.ts:16-170,265-420]`)
  - `src/store/editorStore.ts` (`[repo: src/store/editorStore.ts:86-151]`)
  - `src/store/inspectorStore.ts` (`[repo: src/store/inspectorStore.ts:73-120]`)
  - `src/store/glueStore.ts` (`[repo: src/store/workspaceStore.ts:62]`)
  - `src/__tests__/multiRootSession.test.tsx` (`[contrato: docs/specs/etapa-8/plan.md §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge` de `T-805`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-807 — Barra lateral izquierda multi-raíz y acciones de añadir / soltar sesión en Sidebar y Estantería
- **Requirement anchors:** `REQ-802`, `REQ-803`, `REQ-805`
- **Slice type:** `vertical` — *Justificación:* Renderiza múltiples directorios raíz en paralelo dentro de `LibrarySidebar` con su árbol padre → hijo independiente, acciones «Añadir carpeta a esta sesión…» / «Soltar de la sesión», y conecta las acciones multi-raíz de `BookshelfOverlay`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/multiRootSession.test.tsx src/__tests__/BookshelfAndZoom.test.tsx`
- **Dependencies:** `T-802`, `T-803`, `T-806`
- **Acceptance criteria (textual de `spec.md`):**
  > "Al menos 2 directorios distintos del sistema de archivos coexisten simultáneamente en el panel lateral izquierdo con edición, guardado y actualización de metadatos independientes por raíz." (`AC-803`)
  > "Soltar una raíz entre múltiples montadas la retira del árbol izquierdo, detiene su escucha de eventos del sistema de archivos y deja las demás raíces operativas." (`AC-805`)
- **Files affected:**
  - `src/components/shell/LibrarySidebar.tsx` (`[repo: src/components/shell/LibrarySidebar.tsx:321-510]`)
  - `src/components/bookshelf/BookshelfOverlay.tsx` (`[repo: src/components/bookshelf/BookshelfOverlay.tsx:14-200]`)
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:14-105]`)
  - `src/__tests__/multiRootSession.test.tsx` (`[contrato: docs/specs/etapa-8/plan.md §5]`)
  - `src/__tests__/BookshelfAndZoom.test.tsx` (`[repo: src/__tests__/BookshelfAndZoom.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-808 — Vista unificada «Todas las hojas» entre raíces montadas con insignia de origen y aislamiento de homónimos
- **Requirement anchors:** `REQ-808`
- **Slice type:** `vertical` — *Justificación:* Unifica en Lista y Tablero las hojas cargadas de todos los directorios montados al pulsar «Todas las hojas», mostrando insignia `<Raíz>` / `<Raíz / subcarpeta>` y manteniendo D&D, paleta y edición aislados por raíz.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/multiRootSession.test.tsx src/__tests__/SheetListPane.sort.test.tsx src/__tests__/CorkboardView.test.tsx`
- **Dependencies:** `T-806`, `T-807`
- **Acceptance criteria (textual de `spec.md`):**
  > "Con dos directorios montados en paralelo, «Todas las hojas» muestra las hojas cargadas de ambas raíces con etiqueta identificativa de origen y sin sobrescribir archivos homónimos al editar." (`AC-808`)
- **Files affected:**
  - `src/store/workspaceStore.ts` (`[repo: src/store/workspaceStore.ts:83-170]`)
  - `src/components/shell/SheetListPane.tsx` (`[repo: src/components/shell/SheetListPane.tsx:184-305,585-735]`)
  - `src/components/corkboard/CorkboardView.tsx` (`[repo: src/components/corkboard/CorkboardView.tsx:135-305]`)
  - `src/components/shell/AppShell.tsx` (`[repo: src/components/shell/AppShell.tsx:51-116]`)
  - `src/components/command/CommandPalette.tsx` (`[repo: src/components/command/CommandPalette.tsx:120-140]`)
  - `src/__tests__/multiRootSession.test.tsx` (`[contrato: docs/specs/etapa-8/plan.md §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-809 — Gate de Fase 7 y Cierre de Fase 8 (Auditorías, Informe, Deuda y CHANGELOG)
- **Requirement anchors:** `REQ-801`, `REQ-802`, `REQ-803`, `REQ-804`, `REQ-805`, `REQ-806`, `REQ-807`, `REQ-808`
- **Slice type:** `vertical` — *Justificación:* Valida la suite completa backend/frontend, auditorías transversales Tauri y liquidación formal de `DEBT-012`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `npm run typecheck`, `npm test`, `npm run build`
- **Dependencies:** `T-801`, `T-802`, `T-803`, `T-804`, `T-805`, `T-806`, `T-807`, `T-808`
- **Acceptance criteria (textual de `spec.md`):**
  > "El acceso visual a la Estantería se renderiza en la región izquierda de la ventana y su botón en el extremo derecho queda eliminado." (`AC-801`)
  > "Al menos 2 directorios distintos del sistema de archivos coexisten simultáneamente en el panel lateral izquierdo con edición, guardado y actualización de metadatos independientes por raíz." (`AC-803`)
  > "Con dos directorios montados en paralelo, «Todas las hojas» muestra las hojas cargadas de ambas raíces con etiqueta identificativa de origen y sin sobrescribir archivos homónimos al editar." (`AC-808`)
- **Files affected:**
  - `docs/reports/iteration-8.md` (`[contrato: AGENTS.md §2 Fase 7]`)
  - `docs/debt-register.md` (`[repo: docs/debt-register.md:30]`)
  - `docs/roadmap-v1.1.md` (`[repo: docs/roadmap-v1.1.md:32-40]`)
  - `docs/specs/README.md` (`[repo: docs/specs/README.md:36]`)
  - `CHANGELOG.md` (`[repo: CHANGELOG.md]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no (audita 100% IPC, capabilities, unsafe, async blocking y TODOs)` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## Checklist de Salida de Fase 5 (Gate previo a Fase 6)

- [x] Cada `REQ-*` de `spec.md` está cubierto al menos por una tarea.
- [x] Ninguna tarea carece de `Requirement anchors`.
- [x] Cada tarea es independientemente verificable y tiene mecanismo nombrado.
- [x] Grafo de dependencias acíclico.
- [x] Todas las rutas de `Files affected` están ancladas en `[repo]` o `[contrato]`.
- [x] Criterios de aceptación citados textualmente sin paráfrasis.
