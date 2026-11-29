# Desglose de Tareas — Etapa 3: Tres Paneles Redimensionables, Ordenación y Seriación de `.md`, Filtros Inteligentes y Modo *Glue*

> **Regla de granularidad (Fase 5.2):** Una tarea = una unidad de verificación independiente (máximo 3 aserciones verificables por tarea). Todos los criterios de aceptación están citados textualmente desde [docs/specs/etapa-3/spec.md](spec.md) y todas las rutas están ancladas en `[repo]` o `[contrato]` desde [docs/specs/etapa-3/plan.md](plan.md).

---

## T-301 — Extensión retrocompatible de `PanelLayoutState` para anchos de columnas
- **Requirement anchors:** `REQ-301`
- **Slice type:** `horizontal` — *Justificación:* Habilita la persistencia por dispositivo de las anchuras de Biblioteca y Lista de `.md` sin romper archivos `settings.json` de Etapas 0–2.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml` (test `settings_panel_widths_roundtrip_and_clamp`).
- **Dependencies:** Ninguna.
- **Acceptance criteria (textual de `spec.md`):**
  > "Redimensionamiento interactivo dentro de límites mínimos/máximos, compresión/restauración limpia de columnas y recuperación exacta de anchuras tras recargar la sesión." (`AC-301`)
- **Files affected:**
  - `clio/src-tauri/src/models/settings.rs` (`[repo]`)
  - `clio/src-tauri/src/services/settings_store.rs` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (extensión retrocompatible opcional en `PanelLayoutState` de `app_bootstrap` / `settings_update`) · ¿Requiere `spawn_blocking`? `no` (hereda el de `settings_update`) · ¿Actualiza capability? `no`

---

## T-302 — Escritura atómica de `.order.json` y servicio `set_folder_order`
- **Requirement anchors:** `REQ-303`
- **Slice type:** `vertical` — *Justificación:* Entrega la persistencia atómica completa del orden manual de archivos `.md` y subcarpetas en Rust con supresión de eco.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml` (test `folder_set_order_persists_atomically_and_reorders_subfolders`).
- **Dependencies:** Ninguna.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando reordenamiento de archivos `.md` y subcarpetas, persistencia atómica tras reapertura y reversión segura ante fallo de escritura." (`AC-303`)
- **Files affected:**
  - `clio/src-tauri/src/services/order_resolver.rs` (`[repo]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (solo servicio de dominio; cableado IPC en `T-306`) · ¿Requiere `spawn_blocking`? `sí` (se invocará en `spawn_blocking` en `T-306`) · ¿Actualiza capability? `no`

---

## T-303 — Movimiento seguro de archivos `.md` entre carpetas con renombrado ante colisión
- **Requirement anchors:** `REQ-304`
- **Slice type:** `vertical` — *Justificación:* Implementa `move_sheet` en `WorkspaceService` con validación de contención, renombrado incremental (`(2)`, `(3)`) y actualización de `.order.json` en origen y destino.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml` (test `move_sheet_renames_on_collision_and_updates_order_manifests`).
- **Dependencies:** `T-302`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas cubriendo movimiento simple, colisión con renombrado incremental (`(2)`, `(3)`), preservación del archivo existente y actualización de orden en origen y destino." (`AC-304`)
- **Files affected:**
  - `clio/src-tauri/src/models/workspace.rs` (`[repo]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (cableado IPC en `T-306`) · ¿Requiere `spawn_blocking`? `sí` (en `T-306`) · ¿Actualiza capability? `no`

---

## T-304 — `filter_engine.rs`: consultas inteligentes (`< 10 ms`), filtros persistentes y seriación por carpeta
- **Requirement anchors:** `REQ-305`, `REQ-306`, `REQ-307`
- **Slice type:** `vertical` — *Justificación:* Encapsula el motor de filtros sobre `DashMap<String, SheetSummary>` y la persistencia atómica con recuperación segura de `.clio/filters.json` y `.clio/sort-rules.json`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml` (tests `filter_engine_evaluates_and_or_not_status_goal_days_under_10ms_on_500_sheets`, `filters_crud_persists_atomically_and_recovers_from_corrupt_json`, `sort_rules_persist_per_folder_and_freeze_to_manual`).
- **Dependencies:** Ninguna.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas de cada operador (`AND`/`OR`/`NOT`, texto, estado, meta, días) y verificación de tiempo de evaluación `< 10 ms` sobre un índice de 500 archivos `.md`." (`AC-306`)
  > "Pruebas automatizadas de ciclo completo CRUD de filtros personalizados, persistencia atómica entre sesiones y recuperación segura ante archivo ausente o corrupto." (`AC-307`)
  > "Pruebas automatizadas verificando las cinco reglas de seriación, recuerdo independiente por carpeta entre sesiones, cambio reversible al orden manual y fijación explícita como nuevo orden manual persistido." (`AC-305`)
- **Files affected:**
  - `clio/src-tauri/src/models/workspace.rs` (`[repo]`)
  - `clio/src-tauri/src/services/filter_engine.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/mod.rs` (`[repo]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (cableado IPC en `T-306`) · ¿Requiere `spawn_blocking`? `sí` (en `T-306`) · ¿Actualiza capability? `no`

---

## T-305 — Lectura en lote no bloqueante (`read_sheets_batch`) y división atómica (`split_sheet_at_offset`)
- **Requirement anchors:** `REQ-309`, `REQ-312`, `REQ-313`
- **Slice type:** `vertical` — *Justificación:* Entrega el backend completo para cargar lotes ordenados en *Glue* aislando errores/*cloud placeholders* por archivo y dividir un `.md` en el cursor con nombrado automático e inserción consecutiva en `.order.json`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml` (tests `sheets_read_batch_returns_ordered_items`, `sheets_read_batch_isolates_cloud_placeholder_and_glue_renders_retry_card`, `split_sheet_at_offset_derives_heading_or_fallback_and_inserts_in_order`).
- **Dependencies:** `T-302`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando división exacta sin pérdida de caracteres, derivación automática de nombre por encabezado y respaldo incremental `(parte 2)`, inserción inmediata en la posición consecutiva del orden manual, transferencia de foco y bloqueo limpio en extremos vacíos o solo lectura." (`AC-312`)
  > "Pruebas automatizadas verificando carga progresiva en grupos grandes, renderizado de tarjeta de aviso con botón de reintento para archivo *cloud placeholder* / YAML inválido / error de lectura y recuperación en sitio al reintentar." (`AC-313`)
- **Files affected:**
  - `clio/src-tauri/src/models/workspace.rs` (`[repo]`)
  - `clio/src-tauri/src/services/workspace_service.rs` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (cableado IPC en `T-306`) · ¿Requiere `spawn_blocking`? `sí` (en `T-306`) · ¿Actualiza capability? `no`

---

## T-306 — Contratos IPC `v1`, capabilities mínimas, `tauri-specta` bindings y `ClioBridge`
- **Requirement anchors:** `REQ-303`, `REQ-304`, `REQ-305`, `REQ-306`, `REQ-307`, `REQ-309`, `REQ-312`, `REQ-313`
- **Slice type:** `horizontal` — *Justificación:* Expone los 9 comandos `v1` a través de `tauri-specta`, sincroniza capabilities, regenera `bindings.ts`, extiende `clioBridge.ts` (incluyendo fallback de navegador/tests) y actualiza `docs/contracts/ipc.md`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml` + `npm --prefix clio run typecheck`.
- **Dependencies:** `T-301`, `T-302`, `T-303`, `T-304`, `T-305`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando reordenamiento de archivos `.md` y subcarpetas, persistencia atómica tras reapertura y reversión segura ante fallo de escritura." (`AC-303`)
- **Files affected:**
  - `clio/src-tauri/src/commands/workspace.rs` (`[repo]`)
  - `clio/src-tauri/src/lib.rs` (`[repo]`)
  - `clio/src-tauri/capabilities/default.json` (`[repo]`)
  - `clio/src/ipc/bindings.ts` (`[repo]`)
  - `clio/src/bridge/clioBridge.ts` (`[repo]`)
  - `docs/contracts/ipc.md` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (9 comandos nuevos `v1`) · ¿Requiere `spawn_blocking`? `sí` (todos los comandos con I/O de disco) · ¿Actualiza capability? `sí` (9 permisos `allow-*` en `default.json`)

---

## T-307 — Columnas redimensionables y persistencia de anchuras por dispositivo
- **Requirement anchors:** `REQ-301`
- **Slice type:** `vertical` — *Justificación:* Conecta `ColumnResizeHandle`, `useAppStore`, `LibrarySidebar`, `SheetListPane` y `AppShell` con límites seguros para `>= 1024px`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- ColumnResizeHandle.test.tsx`.
- **Dependencies:** `T-306`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Redimensionamiento interactivo dentro de límites mínimos/máximos, compresión/restauración limpia de columnas y recuperación exacta de anchuras tras recargar la sesión." (`AC-301`)
- **Files affected:**
  - `clio/src/store/appStore.ts` (`[repo]`)
  - `clio/src/components/shell/ColumnResizeHandle.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/AppShell.tsx` (`[repo]`)
  - `clio/src/components/shell/LibrarySidebar.tsx` (`[repo]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[repo]`)
  - `clio/src/__tests__/ColumnResizeHandle.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge.updateSettings`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-308 — Lista virtualizada de archivos `.md` (500+) y búsqueda rápida en `SheetListPane`
- **Requirement anchors:** `REQ-302`, `REQ-308`
- **Slice type:** `vertical` — *Justificación:* Instala `@tanstack/react-virtual` (y `@dnd-kit/*` para `T-310`), virtualiza `SheetListPane` y añade el campo de búsqueda rápida en vivo con limpieza por `Escape`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- SheetListPane.virtualization.test.tsx SheetListPane.quickSearch.test.tsx`.
- **Dependencies:** `T-306`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Prueba automatizada con 500+ archivos `.md` verificando renderizado virtualizado acotado al viewport, visualización de título/extracto/etiquetas/palabras y ausencia de bloqueo de interfaz." (`AC-302`)
  > "Pruebas automatizadas de filtrado en vivo por título/extracto/etiquetas, preservación del orden relativo y limpieza con `Escape`." (`AC-308`)
- **Files affected:**
  - `clio/package.json` (`[repo]`)
  - `clio/src/store/workspaceStore.ts` (`[repo]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[repo]`)
  - `clio/src/__tests__/SheetListPane.virtualization.test.tsx` (`[contrato: §5]`)
  - `clio/src/__tests__/SheetListPane.quickSearch.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-309 — Selector de seriación por carpeta y acción *"Fijar como orden manual"*
- **Requirement anchors:** `REQ-305`
- **Slice type:** `vertical` — *Justificación:* Conecta `sort_rules_get` / `sort_rule_set` y `folder_set_order` en `workspaceStore` y `SheetListPane` para recordar la seriación por carpeta y permitir fijarla como orden manual.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- SheetListPane.sort.test.tsx`.
- **Dependencies:** `T-308`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando las cinco reglas de seriación, recuerdo independiente por carpeta entre sesiones, cambio reversible al orden manual y fijación explícita como nuevo orden manual persistido." (`AC-305`)
- **Files affected:**
  - `clio/src/store/workspaceStore.ts` (`[repo]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[repo]`)
  - `clio/src/__tests__/SheetListPane.sort.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-310 — Drag & Drop de reordenamiento y movimiento entre carpetas + respaldo accesible
- **Requirement anchors:** `REQ-303`, `REQ-304`
- **Slice type:** `vertical` — *Justificación:* Integra `DndContext` en `AppShell`, `@dnd-kit/sortable` en `SheetListPane` y `LibrarySidebar` (reordenamiento de `.md` y subcarpetas + drop de `.md` en carpetas) junto con acciones accesibles (*Subir / Bajar / Mover a…*) y reversión optimista ante error.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- dndReorder.test.tsx`.
- **Dependencies:** `T-307`, `T-309`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando reordenamiento de archivos `.md` y subcarpetas, persistencia atómica tras reapertura y reversión segura ante fallo de escritura." (`AC-303`)
  > "Pruebas automatizadas cubriendo movimiento simple, colisión con renombrado incremental (`(2)`, `(3)`), preservación del archivo existente y actualización de orden en origen y destino." (`AC-304`)
- **Files affected:**
  - `clio/src/store/workspaceStore.ts` (`[repo]`)
  - `clio/src/components/shell/AppShell.tsx` (`[repo]`)
  - `clio/src/components/shell/LibrarySidebar.tsx` (`[repo]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[repo]`)
  - `clio/src/__tests__/dndReorder.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-311 — UI de Filtros Inteligentes en `LibrarySidebar` y `SmartFilterModal`
- **Requirement anchors:** `REQ-306`, `REQ-307`
- **Slice type:** `vertical` — *Justificación:* Permite crear, editar, aplicar y borrar filtros inteligentes personalizados desde la Biblioteca conectados a `index_query_filter`, `filters_list` y `filters_save_all`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- SmartFilterModal.test.tsx`.
- **Dependencies:** `T-306`, `T-308`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas de cada operador (`AND`/`OR`/`NOT`, texto, estado, meta, días) y verificación de tiempo de evaluación `< 10 ms` sobre un índice de 500 archivos `.md`." (`AC-306`)
  > "Pruebas automatizadas de ciclo completo CRUD de filtros personalizados, persistencia atómica entre sesiones y recuperación segura ante archivo ausente o corrupto." (`AC-307`)
- **Files affected:**
  - `clio/src/store/workspaceStore.ts` (`[repo]`)
  - `clio/src/components/shell/LibrarySidebar.tsx` (`[repo]`)
  - `clio/src/components/shell/SmartFilterModal.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/SmartFilterModal.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-312 — `useGlueStore`: carga progresiva, autoguardado selectivo y reconciliación externa por archivo
- **Requirement anchors:** `REQ-309`, `REQ-311`, `REQ-313`, `REQ-314`
- **Slice type:** `vertical` — *Justificación:* Aísla todo el estado y la cola de autoguardado por `relPath` del Modo *Glue*, incluyendo lotes progresivos (`visibleCount`), reintento individual por archivo fallido y recarga limpia vs. conflicto no destructivo ante deltas externos.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- glueStore.selectiveAutosave.test.tsx glueStore.externalDeltaAndConflict.test.tsx`.
- **Dependencies:** `T-306`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando que solo los archivos sucios disparan escritura en disco, preservación exacta de YAML e independencia ante fallos parciales." (`AC-311`)
  > "Pruebas automatizadas de cambio externo simultáneo sobre mezcla de archivos limpios y sucios en *Glue*, verificando recarga selectiva, cero pérdida de palabras y creación de copia hermana de conflicto solo para el archivo en conflicto." (`AC-314`)
- **Files affected:**
  - `clio/src/store/glueStore.ts` (`[contrato: §2.2]`)
  - `clio/src/store/workspaceStore.ts` (`[repo]`)
  - `clio/src/__tests__/glueStore.selectiveAutosave.test.tsx` (`[contrato: §5]`)
  - `clio/src/__tests__/glueStore.externalDeltaAndConflict.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-313 — `<GlueEditorStack />` y `<GlueSheetEditor />`: navegación `↑/↓`, historial independiente y tarjetas de reintento
- **Requirement anchors:** `REQ-309`, `REQ-310`, `REQ-313`
- **Slice type:** `vertical` — *Justificación:* Monta las instancias coordinadas de `CodeMirror 6` en flujo continuo con divisores por archivo, transferencia de foco `↑/↓` entre fronteras, carga progresiva (*"Cargar más"*) y tarjetas no bloqueantes con botón *Reintentar*.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- GlueEditorStack.navigationAndUndo.test.tsx GlueEditorStack.activation.test.tsx`.
- **Dependencies:** `T-312`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando cruce de foco `↑`/`↓` entre fronteras de archivos en *Glue*, aislamiento del historial `undo/redo` por archivo y salto seguro sobre bloques no editables." (`AC-310`)
  > "Pruebas automatizadas verificando carga progresiva en grupos grandes, renderizado de tarjeta de aviso con botón de reintento para archivo *cloud placeholder* / YAML inválido / error de lectura y recuperación en sitio al reintentar." (`AC-313`)
- **Files affected:**
  - `clio/src/editor/GlueSheetEditor.tsx` (`[contrato: §2.2]`)
  - `clio/src/editor/GlueEditorStack.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/GlueEditorStack.navigationAndUndo.test.tsx` (`[contrato: §5]`)
  - `clio/src/__tests__/GlueEditorStack.activation.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-314 — Integración en `EditorStage`, botón *"Editar grupo en Glue"* y *Split at Cursor* (`Ctrl/Cmd+Shift+S`)
- **Requirement anchors:** `REQ-309`, `REQ-312`
- **Slice type:** `vertical` — *Justificación:* Conecta la entrada/salida de *Glue* (desde carpeta, filtro inteligente o selección múltiple en `SheetListPane` / `LibrarySidebar`), la conmutación en `EditorStage`, el atajo `Ctrl/Cmd+Shift+S` en `shortcuts.ts` y los comandos en `CommandPalette.tsx`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- splitSheet.test.tsx`.
- **Dependencies:** `T-310`, `T-311`, `T-313`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Pruebas automatizadas verificando entrada a *Glue* desde carpeta, desde filtro inteligente y desde selección múltiple, respeto exacto del orden activo, divisores visibles y salida limpia con *flush*." (`AC-309`)
  > "Pruebas automatizadas verificando división exacta sin pérdida de caracteres, derivación automática de nombre por encabezado y respaldo incremental `(parte 2)`, inserción inmediata en la posición consecutiva del orden manual, transferencia de foco y bloqueo limpio en extremos vacíos o solo lectura." (`AC-312`)
- **Files affected:**
  - `clio/src/components/shell/EditorStage.tsx` (`[repo]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[repo]`)
  - `clio/src/components/shell/LibrarySidebar.tsx` (`[repo]`)
  - `clio/src/editor/EditorCanvas.tsx` (`[repo]`)
  - `clio/src/lib/shortcuts.ts` (`[repo]`)
  - `clio/src/components/command/CommandPalette.tsx` (`[repo]`)
  - `clio/src/__tests__/splitSheet.test.tsx` (`[contrato: §5]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge.splitSheetAtOffset`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-315 — Validación transversal (Fase 7) y cierre + retiro del Lote 3 de `neo/` (Fase 8)
- **Requirement anchors:** `REQ-301`, `REQ-302`, `REQ-303`, `REQ-304`, `REQ-305`, `REQ-306`, `REQ-307`, `REQ-308`, `REQ-309`, `REQ-310`, `REQ-311`, `REQ-312`, `REQ-313`, `REQ-314`
- **Slice type:** `vertical` — *Justificación:* Ejecuta el gate completo de Fase 7 (`cargo test --manifest-path clio/src-tauri/Cargo.toml`, `clippy`, `fmt`, `vitest`, `typecheck`, `build`, auditorías IPC/capabilities/unsafe/async/todos), genera `docs/reports/iteration-3.md` y ejecuta Fase 8 retirando el Lote 3 de `docs/neo-retirement.md`.
- **Independently verifiable:** `sí` — *Mecanismo:* Suite completa Rust + Vitest + `tsc` + `vite build` + informe `docs/reports/iteration-3.md` sin ningún ❌.
- **Dependencies:** `T-314`.
- **Acceptance criteria (textual de `spec.md`):**
  > "Evaluación de filtros inteligentes sobre 500 archivos `.md`: `< 10 ms`." / "Desplazamiento en lista virtualizada con 500+ archivos `.md`: fluido sin bloqueo del hilo principal."
- **Files affected:**
  - `docs/reports/iteration-3.md` (`[contrato: §6]`)
  - `docs/neo-retirement.md` (`[repo]`)
  - `CHANGELOG.md` (`[repo]`)
  - `docs/specs/README.md` (`[repo]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (auditoría) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no` (auditoría)

---

## Checklist de Salida de Fase 5 (Gate previo a Fase 6)

- [x] Cada `REQ-*` (`REQ-301` a `REQ-314`) de `spec.md` está cubierto al menos por una tarea.
- [x] Ninguna tarea carece de `Requirement anchors`.
- [x] Cada tarea es independientemente verificable y tiene mecanismo nombrado.
- [x] Grafo de dependencias acíclico (`T-301..T-305 → T-306 → T-307..T-314 → T-315`).
- [x] Todas las rutas de `Files affected` están ancladas en `[repo]` o `[contrato]`.
- [x] Criterios de aceptación citados textualmente sin paráfrasis.
