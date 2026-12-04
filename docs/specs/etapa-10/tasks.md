# Desglose de Tareas — Etapa 10: Tablero de Tarjetas Accionable, Menú Contextual y Secuenciación sin Arrastre

> **Estado:** ✅ Completada (Iteración 10 — Tareas `T-1001` a `T-1008` verificadas; Gate Fase 7 en [iteration-10.md](../../reports/iteration-10.md)).
> **Regla de granularidad (Fase 5.2):** Cada tarea entrega valor verificable de forma independiente (<= 3 aserciones por tarea) y cita textualmente su criterio de aceptación desde [`docs/specs/etapa-10/spec.md`](spec.md).
> **Regla estricta Rust (`AGENTS.md §4`):** Toda ejecución de pruebas Rust usa siempre `cargo test --manifest-path src-tauri/Cargo.toml`.

---

## Resumen de Planificación (Etapa 10)

| Tarea | Requisitos (`REQ-*`) | Estado |
| :--- | :--- | :--- |
| `T-1001` | `REQ-1002`, `REQ-1003` | ✅ Completada (`RED → GREEN`, Rust + `tauri-specta` + `clioBridge.ts`) |
| `T-1002` | `REQ-1001` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-1003` | `REQ-1003`, `REQ-1004`, `REQ-1007` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-1004` | `REQ-1005` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-1005` | `REQ-1002`, `REQ-1004` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-1006` | `REQ-1003`, `REQ-1006` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-1007` | `REQ-1007` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-1008` | `REQ-1001`–`REQ-1007` | ✅ Completada (Gate Fase 7: 56/56 Rust, 93/93 Vitest, 6/6 auditorías) |

---

## T-1001 — Comandos IPC `fs_duplicate_sheet` y `fs_create_sheet_after` en Rust, capabilities y `clioBridge`
- **Requirement anchors:** `REQ-1002`, `REQ-1003`
- **Slice type:** `horizontal` — *Justificación:* Habilita duplicación atómica con sufijo único y creación de hoja inmediatamente después de otra, actualizando `.order.json` y el índice incremental con soporte multi-raíz y rechazo en archivos en la nube o YAML malformado.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Cada acción del menú contextual y del botón `⋯` es operable con ratón y teclado, ejecuta el cambio real sobre disco y actualiza la tarjeta en el tablero sin recargar la vista." (`AC-1002`)
  > "Las operaciones de secuenciación, creación posicional y duplicación persisten en disco y sincronizan el orden exacto en Lista de hojas y Vista continua." (`AC-1003`)
- **Files affected:**
  - `src-tauri/src/services/workspace_service.rs` (`[repo: src-tauri/src/services/workspace_service.rs:672-751,1453-1533]`)
  - `src-tauri/src/commands/workspace.rs` (`[repo: src-tauri/src/commands/workspace.rs]`)
  - `src-tauri/src/lib.rs`, `src-tauri/build.rs`, `src-tauri/capabilities/default.json`
  - `docs/contracts/ipc.md` (`[contrato: docs/contracts/ipc.md §2, §3]`)
  - `src/ipc/bindings.ts`, `src/bridge/clioBridge.ts`
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`fs_duplicate_sheet`, `fs_create_sheet_after`, promovidos a `v1` activos) · ¿Requiere `spawn_blocking`? `sí` · ¿Actualiza capability? `sí` (`allow-fs-duplicate-sheet`, `allow-fs-create-sheet-after`)

---

## T-1002 — Supresión quirúrgica del menú contextual nativo del navegador fuera de campos editables
- **Requirement anchors:** `REQ-1001`
- **Slice type:** `vertical` — *Justificación:* Suprime *Atrás/Actualizar/Imprimir/Inspeccionar* en toda superficie no editable de la interfaz preservando copiar/cortar/pegar dentro de `input`, `textarea` y el editor CodeMirror.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/corkboardContextMenuStage10.test.tsx`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Hacer clic derecho en cualquier parte de una tarjeta del tablero nunca abre el menú nativo del navegador." (`AC-1001`)
- **Files affected:**
  - `src/components/shell/AppShell.tsx` (`[repo: src/components/shell/AppShell.tsx:184-258]`)
  - `src/__tests__/corkboardContextMenuStage10.test.tsx` *(nuevo)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-1003 — Acciones posicionales, secuenciación, movimiento con flush y operaciones en lote en stores
- **Requirement anchors:** `REQ-1003`, `REQ-1004`, `REQ-1007`
- **Slice type:** `horizontal` — *Justificación:* Centraliza en `workspaceStore`, `workbenchViewStore` y `exportStore` la duplicación, creación posicional, secuenciación (*inicio/antes/después/final* con opción *fijar a manual*), movimiento seguro con flush previo, vista dividida de hoja específica, exportación individual/lote y acciones en lote tolerantes a tarjetas protegidas.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/corkboardSequencingStage10.test.tsx`
- **Dependencies:** `T-1001`
- **Acceptance criteria (textual de `spec.md`):**
  > "Las operaciones de secuenciación, creación posicional y duplicación persisten en disco y sincronizan el orden exacto en Lista de hojas y Vista continua." (`AC-1003`)
  > "Mover una tarjeta mediante el submenú traslada el archivo en disco sin sobrescribir archivos homónimos y mantiene el contenido íntegro." (`AC-1004`)
  > "La selección múltiple (`Ctrl+clic` y `Shift+clic`) muestra indicador visual y barra/menú de lote, ejecutando cambios de estado, traslado a carpeta, apertura en Vista continua, exportación y envío a papelera sobre todo el subconjunto seleccionado." (`AC-1007`)
- **Files affected:**
  - `src/store/workspaceStore.ts` (`[repo: src/store/workspaceStore.ts:835-1040]`)
  - `src/store/workbenchViewStore.ts` (`[repo: src/store/workbenchViewStore.ts:25,60-85]`)
  - `src/store/exportStore.ts` (`[repo: src/store/exportStore.ts:178,226-260]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge` de `T-1001` y comandos `v1` vigentes) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-1004 — Barra de herramientas integrada del Tablero de tarjetas
- **Requirement anchors:** `REQ-1005`
- **Slice type:** `vertical` — *Justificación:* Agrega `+ Nueva tarjeta`, selector de criterio de orden, botón *Fijar orden actual como manual*, conmutador *Incluir subcarpetas* y aviso explicativo en vistas globales/filtradas directamente en la cabecera del tablero.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/corkboardSequencingStage10.test.tsx`
- **Dependencies:** `T-1003`
- **Acceptance criteria (textual de `spec.md`):**
  > "Todas las operaciones de creación, ordenación y conmutación de alcance del tablero funcionan con la barra lateral y la lista de hojas cerradas." (`AC-1005`)
- **Files affected:**
  - `src/components/corkboard/CorkboardView.tsx` (`[repo: src/components/corkboard/CorkboardView.tsx:260-310]`)
  - `src/i18n/locales/en.json`, `src/i18n/locales/es.json`
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-1005 — Menú contextual propio y botón `⋯` (11 acciones) en cada tarjeta del tablero
- **Requirement anchors:** `REQ-1002`, `REQ-1004`
- **Slice type:** `vertical` — *Justificación:* Ofrece clic derecho, botón `⋯` y `Shift+F10` sobre cada tarjeta con las 11 acciones completas (incluyendo submenús *Secuenciar ▸*, *Mover a carpeta ▸* y *Estado ▸*) y protección deshabilitada con tooltip en archivos remotos o YAML dañado.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/corkboardContextMenuStage10.test.tsx`
- **Dependencies:** `T-1002`, `T-1003`
- **Acceptance criteria (textual de `spec.md`):**
  > "Cada acción del menú contextual y del botón `⋯` es operable con ratón y teclado, ejecuta el cambio real sobre disco y actualiza la tarjeta en el tablero sin recargar la vista." (`AC-1002`)
  > "Mover una tarjeta mediante el submenú traslada el archivo en disco sin sobrescribir archivos homónimos y mantiene el contenido íntegro." (`AC-1004`)
- **Files affected:**
  - `src/components/corkboard/CardContextMenu.tsx` *(nuevo)*
  - `src/components/corkboard/CorkboardView.tsx` (`[repo: src/components/corkboard/CorkboardView.tsx:47-165]`)
  - `src/i18n/locales/en.json`, `src/i18n/locales/es.json`
  - `src/__tests__/corkboardContextMenuStage10.test.tsx`
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-1006 — Secuenciación por teclado (`Alt+Flechas`), flujo «Fijar a manual» y renombrado rápido `F2`
- **Requirement anchors:** `REQ-1003`, `REQ-1006`
- **Slice type:** `vertical` — *Justificación:* Permite reordenar tarjetas enfocadas con `Alt+Flechas` (ofreciendo fijar a orden manual en un clic si el orden era automático) y renombrar en línea con `F2` conservando la posición exacta y rechazando vacíos o colisiones.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/corkboardSequencingStage10.test.tsx src/__tests__/corkboardBatchAndRenameStage10.test.tsx`
- **Dependencies:** `T-1003`, `T-1005`
- **Acceptance criteria (textual de `spec.md`):**
  > "Las operaciones de secuenciación, creación posicional y duplicación persisten en disco y sincronizan el orden exacto en Lista de hojas y Vista continua." (`AC-1003`)
  > "Renombrar desde el tablero conserva la posición exacta de la tarjeta en el orden de la carpeta y rechaza colisiones sin pérdida de datos." (`AC-1006`)
- **Files affected:**
  - `src/components/corkboard/CorkboardView.tsx`
  - `src/__tests__/corkboardSequencingStage10.test.tsx` *(nuevo)*
  - `src/__tests__/corkboardBatchAndRenameStage10.test.tsx` *(nuevo)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-1007 — Selección múltiple (`Ctrl+clic` / `Shift+clic`) y barra de acciones en lote
- **Requirement anchors:** `REQ-1007`
- **Slice type:** `vertical` — *Justificación:* Habilita selección individual, aditiva y por rango en el Tablero de tarjetas con barra de lote para cambiar estado, mover de carpeta, abrir en Vista continua, exportar selección o mover a papelera, omitiendo tarjetas protegidas con aviso claro.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/corkboardBatchAndRenameStage10.test.tsx`
- **Dependencies:** `T-1003`, `T-1005`
- **Acceptance criteria (textual de `spec.md`):**
  > "La selección múltiple (`Ctrl+clic` y `Shift+clic`) muestra indicador visual y barra/menú de lote, ejecutando cambios de estado, traslado a carpeta, apertura en Vista continua, exportación y envío a papelera sobre todo el subconjunto seleccionado." (`AC-1007`)
- **Files affected:**
  - `src/components/corkboard/CorkboardView.tsx`
  - `src/components/corkboard/CardContextMenu.tsx`
  - `src/i18n/locales/en.json`, `src/i18n/locales/es.json`
  - `src/__tests__/corkboardBatchAndRenameStage10.test.tsx`
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-1008 — Gate de Validación Fase 7, Cierre Fase 8 y compilación del binario con Etapa 10 integrada
- **Requirement anchors:** `REQ-1001`, `REQ-1002`, `REQ-1003`, `REQ-1004`, `REQ-1005`, `REQ-1006`, `REQ-1007`
- **Slice type:** `horizontal` — *Justificación:* Verifica la suite completa Rust + Vitest + TypeScript + auditorías transversales, liquida `DEBT-009`, actualiza la documentación de cierre y compila la aplicación de escritorio (`v1.1.0-rc.1`) lista para pruebas manuales.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `npm run typecheck`, `npm test`, `npm run build` y compilación Tauri.
- **Dependencies:** `T-1004`, `T-1005`, `T-1006`, `T-1007`
- **Acceptance criteria (textual de `spec.md`):**
  > "Cobertura `100 %` de los criterios `AC-1001` a `AC-1007` verificados con evidencia en `docs/reports/iteration-10.md`, liquidación de `DEBT-009` y compilación exitosa." *(Síntesis Gate Fase 7–8)*
- **Files affected:**
  - `docs/reports/iteration-10.md` *(nuevo)*
  - `docs/debt-register.md`, `docs/roadmap-v1.1.md`, `docs/specs/README.md`, `docs/specs/etapa-10/plan.md`, `docs/specs/etapa-10/tasks.md`, `CHANGELOG.md`
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - **Regla estricta Rust:** ejecutar exactamente `cargo test --manifest-path src-tauri/Cargo.toml`
