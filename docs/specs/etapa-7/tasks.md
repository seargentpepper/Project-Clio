# Desglose de Tareas — Etapa 7: Estabilización Crítica (Barra Superior, Exportación Real, RAM Segura y Alcance de Carpetas)

> **Estado:** ✅ **Completada y verificada (Iteración 7)** — `T-701` a `T-710` cerradas. Ver [`docs/reports/iteration-7.md`](../../reports/iteration-7.md).
> **Regla de granularidad (Fase 5.2):** Cada tarea entrega valor verificable de forma independiente (<= 3 aserciones por tarea) y cita textualmente su criterio de aceptación desde [`docs/specs/etapa-7/spec.md`](spec.md).
> **Regla estricta Rust (`AGENTS.md §4`):** Toda ejecución de pruebas Rust usa siempre `cargo test --manifest-path src-tauri/Cargo.toml`.

---

## T-701 — Corregir clic único sobre íconos SVG en barra superior
- **Requirement anchors:** `REQ-701`
- **Slice type:** `vertical` — *Justificación:* Resuelve de punta a punta la interacción de usuario sobre cualquier botón de la barra superior evitando el secuestro por arrastre y maximizado accidental.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/titlebar-win-linux.test.tsx`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "El 100 % de los botones de la barra superior responden a un único evento de clic sobre su área completa (incluido el gráfico interior) con cero activaciones de arrastre o maximizado accidental." (`AC-701`)
- **Files affected:**
  - `src/components/shell/TitleBar.tsx` (`[repo: src/components/shell/TitleBar.tsx:64-78]`)
  - `src/__tests__/titlebar-win-linux.test.tsx` (`[repo: src/__tests__/titlebar-win-linux.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-702 — Alinear serialización `serde` ↔ `tauri-specta` en modelos de exportación y probar contrato JSON real
- **Requirement anchors:** `REQ-702`
- **Slice type:** `horizontal` — *Justificación:* Restaura el contrato binario/JSON entre Frontend y Backend para todas las variantes de estilo editorial y tamaño de papel que hoy bloquean `PDF`, `DOCX`, `HTML`, `RTF`, `Markdown` y `Text`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Las pruebas automatizadas de contrato y de interfaz verifican previsualización exitosa y salida válida para la totalidad de combinaciones de formato, estilo editorial y tamaño de papel disponibles." (`AC-702`)
- **Files affected:**
  - `src-tauri/src/models/export.rs` (`[repo: src-tauri/src/models/export.rs:19-46]`)
  - `src-tauri/src/services/export/mod.rs` (`[repo: src-tauri/src/services/export/mod.rs:355-549]`)
  - `src/ipc/bindings.ts` (`[repo: src/ipc/bindings.ts:382-396]`, verificación sin diff tras `export_ts_bindings`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (alineación de deserialización sin cambio de firma `v1`, `[contrato: docs/specs/etapa-7/plan.md §3.1]`) · ¿Requiere `spawn_blocking`? `ya implementado en commands/export.rs` · ¿Actualiza capability? `no`

---

## T-703 — Manejo defensivo de errores de exportación y etiqueta «Markdown limpio» con explicación
- **Requirement anchors:** `REQ-702`, `REQ-703`
- **Slice type:** `vertical` — *Justificación:* Garantiza que la vista de exportación nunca quede atrapada en *«Generating preview…»* ante errores de comunicación y comunica con claridad el propósito de unificar y limpiar Markdown.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/QuickExportPopover.test.tsx`
- **Dependencies:** `T-702`
- **Acceptance criteria (textual de `spec.md`):**
  > "Las pruebas automatizadas de contrato y de interfaz verifican previsualización exitosa y salida válida para la totalidad de combinaciones de formato, estilo editorial y tamaño de papel disponibles." (`AC-702`)
  > "El usuario distingue visualmente la pestaña «Markdown limpio» con su texto explicativo y su resultado compilado omite bloques YAML internos y comentarios privados cuando las casillas de limpieza están activas." (`AC-703`)
- **Files affected:**
  - `src/store/exportStore.ts` (`[repo: src/store/exportStore.ts:327-335,373-376]`)
  - `src/components/export/QuickExportPopover.tsx` (`[repo: src/components/export/QuickExportPopover.tsx:65-77,260-290,551-571]`)
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:14-97]`)
  - `src/__tests__/QuickExportPopover.test.tsx` (`[repo: src/__tests__/QuickExportPopover.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-704 — Respaldo `.zip` en streaming directo a disco con allowlist estricta de archivos del proyecto
- **Requirement anchors:** `REQ-705`
- **Slice type:** `horizontal` — *Justificación:* Elimina el buffer `Vec<u8>` completo en RAM durante respaldos `.zip` y evita comprimir archivos multimedia pesados o binarios ajenos al manuscrito.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Un respaldo `.zip` o la vigilancia de cambios sobre una carpeta con archivos binarios grandes no carga los binarios en memoria y mantiene el delta de RAM por debajo de `100 MB` sobre el consumo base." (`AC-705`)
- **Files affected:**
  - `src-tauri/src/services/backup_service.rs` (`[repo: src-tauri/src/services/backup_service.rs:23-226,283-331]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `ya delegado en commands/backup.rs` · ¿Actualiza capability? `no`

---

## T-705 — Política segura opt-in de respaldo diario y preferencia de carpetas vacías
- **Requirement anchors:** `REQ-706`
- **Slice type:** `vertical` — *Justificación:* Evita disparar respaldos `.zip` al explorar carpetas genéricas como Descargas, ofreciendo un aviso discreto no bloqueante con acción explícita para activar el respaldo por carpeta.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml` y `npx vitest run src/__tests__/workspace-ui.test.tsx`
- **Dependencies:** `T-704`
- **Acceptance criteria (textual de `spec.md`):**
  > "Abrir una carpeta sin respaldo activado no crea archivos `.zip` ni carpetas ocultas y presenta un aviso discreto con acción explícita para habilitar el respaldo diario automático de esa carpeta." (`AC-706`)
- **Files affected:**
  - `src-tauri/src/models/settings.rs` (`[repo: src-tauri/src/models/settings.rs:136-202]`)
  - `src-tauri/src/services/settings_store.rs` (`[repo: src-tauri/src/services/settings_store.rs:97-138]`)
  - `src-tauri/src/lib.rs` (`[repo: src-tauri/src/lib.rs:155-247]`)
  - `src/ipc/bindings.ts` (`[repo: src/ipc/bindings.ts:403,422]`, regenerado vía `tauri-specta`)
  - `src/bridge/clioBridge.ts` (`[repo: src/bridge/clioBridge.ts:173-198,482-510]`)
  - `src/store/appStore.ts` (`[repo: src/store/appStore.ts:40-189]`)
  - `src/store/workspaceStore.ts` (`[repo: src/store/workspaceStore.ts:228-301]`)
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:14-97]`)
  - `src/__tests__/workspace-ui.test.tsx` (`[repo: src/__tests__/workspace-ui.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (extensión retrocompatible `#[serde(default)]` en `UserSettings` / `SettingsPatch`, `[contrato: docs/specs/etapa-7/plan.md §3.2]`) · ¿Requiere `spawn_blocking`? `ya implementado en commands/app.rs` · ¿Actualiza capability? `no`

---

## T-706 — Filtrado previo de binarios en vigilancia (`WorkspaceWatcher`) y actualización incremental de índice
- **Requirement anchors:** `REQ-705`
- **Slice type:** `horizontal` — *Justificación:* Evita que cambios en descargas/multimedia disparen `fs::read()` en el watcher y elimina re-escaneos recursivos totales en cada guardado o CRUD.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Un respaldo `.zip` o la vigilancia de cambios sobre una carpeta con archivos binarios grandes no carga los binarios en memoria y mantiene el delta de RAM por debajo de `100 MB` sobre el consumo base." (`AC-705`)
- **Files affected:**
  - `src-tauri/src/services/workspace_watcher.rs` (`[repo: src-tauri/src/services/workspace_watcher.rs:52-133,151-223]`)
  - `src-tauri/src/services/workspace_service.rs` (`[repo: src-tauri/src/services/workspace_service.rs:192,264,350,376,633,688,780,961,1017,1165]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `ya delegado en commands/workspace.rs` · ¿Actualiza capability? `no`

---

## T-707 — Escaneo ligero inicial y comando IPC `workspace_load_folder` para carga perezosa padre → hijo
- **Requirement anchors:** `REQ-704`, `REQ-708`
- **Slice type:** `vertical` — *Justificación:* Introduce la arquitectura padre → hijo en Rust: `workspace_open` calcula conteos sin leer cuerpos anidados y `workspace_load_folder` carga ramas bajo demanda.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** `T-706`
- **Acceptance criteria (textual de `spec.md`):**
  > "Al abrir una carpeta con subcarpetas anidadas, ninguna subcarpeta inicia expandida ni lee cuerpos `.md` anidados; al hacer clic en una subcarpeta hija sus hojas se incorporan a la sesión, y las carpetas sin `.md` pueden ocultarse sin modificar ningún archivo en disco." (`AC-704`)
  > "Todo directorio con subcarpetas muestra con precisión el par directas y total (`directas / totales`), actualizándose incrementalmente al crear, renombrar o borrar hojas." (`AC-708`)
- **Files affected:**
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:23-68]`, `[contrato: docs/specs/etapa-7/plan.md §3.3]`)
  - `src-tauri/src/models/workspace.rs` (`[repo: src-tauri/src/models/workspace.rs:80-95]`)
  - `src-tauri/src/services/workspace_service.rs` (`[repo: src-tauri/src/services/workspace_service.rs:121-156,1230-1474]`)
  - `src-tauri/src/commands/workspace.rs` (`[repo: src-tauri/src/commands/workspace.rs:20-51]`)
  - `src-tauri/src/lib.rs` (`[repo: src-tauri/src/lib.rs:18-69]`)
  - `src-tauri/build.rs` (`[repo: src-tauri/build.rs:8-50]`)
  - `src-tauri/capabilities/default.json` (`[repo: src-tauri/capabilities/default.json:16-57]`)
  - `src/ipc/bindings.ts` (`[repo: src/ipc/bindings.ts]`, regenerado vía `tauri-specta`)
  - `src/bridge/clioBridge.ts` (`[repo: src/bridge/clioBridge.ts:354-360,526-537]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`workspace_load_folder` `v1`) · ¿Requiere `spawn_blocking`? `sí (lectura y parseo de archivos .md en disco)` · ¿Actualiza capability? `sí (allow-workspace-load-folder)`

---

## T-708 — Árbol lateral colapsado por defecto, carga bajo clic y filtro de carpetas vacías
- **Requirement anchors:** `REQ-704`, `REQ-708`
- **Slice type:** `vertical` — *Justificación:* Conecta la navegación lateral con `workspace_load_folder`, inicia colapsada, muestra conteo dual (`directas / totales`) y permite ocultar carpetas sin documentos `.md`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/workspace-ui.test.tsx`
- **Dependencies:** `T-705`, `T-707`
- **Acceptance criteria (textual de `spec.md`):**
  > "Al abrir una carpeta con subcarpetas anidadas, ninguna subcarpeta inicia expandida ni lee cuerpos `.md` anidados; al hacer clic en una subcarpeta hija sus hojas se incorporan a la sesión, y las carpetas sin `.md` pueden ocultarse sin modificar ningún archivo en disco." (`AC-704`)
  > "Todo directorio con subcarpetas muestra con precisión el par directas y total (`directas / totales`), actualizándose incrementalmente al crear, renombrar o borrar hojas." (`AC-708`)
- **Files affected:**
  - `src/store/workspaceStore.ts` (`[repo: src/store/workspaceStore.ts:16-54,310-318]`)
  - `src/components/shell/LibrarySidebar.tsx` (`[repo: src/components/shell/LibrarySidebar.tsx:39-187,285-433]`)
  - `src/__tests__/workspace-ui.test.tsx` (`[repo: src/__tests__/workspace-ui.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge` de `T-707`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-709 — Hojas directas por defecto, conmutador «Incluir subcarpetas» e insignia de origen en Lista y Tablero
- **Requirement anchors:** `REQ-707`, `REQ-708`
- **Slice type:** `vertical` — *Justificación:* Resuelve la discrepancia de los 42/66 documentos `.md` mostrando las hojas directas por defecto y habilitando acceso completo a las hojas hijas al activar el conmutador.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/SheetListPane.sort.test.tsx src/__tests__/CorkboardView.test.tsx`
- **Dependencies:** `T-707`, `T-708`
- **Acceptance criteria (textual de `spec.md`):**
  > "Al seleccionar una carpeta padre (muestra `6` directas + `36` en subcarpetas = `42` totales), inicialmente muestra las `6` hojas directas, y al activar «Incluir subcarpetas» o navegar a los hijos permite consultar e interactuar con las `42` hojas mostrando la subcarpeta de origen." (`AC-707`)
  > "Todo directorio con subcarpetas muestra con precisión el par directas y total (`directas / totales`), actualizándose incrementalmente al crear, renombrar o borrar hojas." (`AC-708`)
- **Files affected:**
  - `src/store/workspaceStore.ts` (`[repo: src/store/workspaceStore.ts:78-150]`)
  - `src/components/shell/SheetListPane.tsx` (`[repo: src/components/shell/SheetListPane.tsx:76-280,416-489]`)
  - `src/components/corkboard/CorkboardView.tsx` (`[repo: src/components/corkboard/CorkboardView.tsx:39-225]`)
  - `src/__tests__/SheetListPane.sort.test.tsx` (`[repo: src/__tests__/SheetListPane.sort.test.tsx]`)
  - `src/__tests__/CorkboardView.test.tsx` (`[repo: src/__tests__/CorkboardView.test.tsx]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-710 — Gate de Fase 7 y Cierre de Fase 8 (Auditorías, Informe, Deuda y CHANGELOG)
- **Requirement anchors:** `REQ-701`, `REQ-702`, `REQ-703`, `REQ-704`, `REQ-705`, `REQ-706`, `REQ-707`, `REQ-708`
- **Slice type:** `vertical` — *Justificación:* Certifica la suite completa backend/frontend, auditorías transversales Tauri y liquidación formal de las deudas `DEBT-003`–`DEBT-006`.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `npm run typecheck`, `npm test`, `npm run build`
- **Dependencies:** `T-701`, `T-702`, `T-703`, `T-704`, `T-705`, `T-706`, `T-707`, `T-708`, `T-709`
- **Acceptance criteria (textual de `spec.md`):**
  > "El 100 % de los botones de la barra superior responden a un único evento de clic sobre su área completa (incluido el gráfico interior) con cero activaciones de arrastre o maximizado accidental." (`AC-701`)
  > "Las pruebas automatizadas de contrato y de interfaz verifican previsualización exitosa y salida válida para la totalidad de combinaciones de formato, estilo editorial y tamaño de papel disponibles." (`AC-702`)
  > "Al seleccionar una carpeta padre (muestra `6` directas + `36` en subcarpetas = `42` totales), inicialmente muestra las `6` hojas directas, y al activar «Incluir subcarpetas» o navegar a los hijos permite consultar e interactuar con las `42` hojas mostrando la subcarpeta de origen." (`AC-707`)
- **Files affected:**
  - `docs/reports/iteration-7.md` (`[contrato: AGENTS.md §2 Fase 7]`)
  - `docs/debt-register.md` (`[repo: docs/debt-register.md:21-24]`)
  - `docs/roadmap-v1.1.md` (`[repo: docs/roadmap-v1.1.md]`)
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
