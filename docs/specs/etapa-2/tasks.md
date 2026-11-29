# Desglose de Tareas — Etapa 2: Lienzo Híbrido `CodeMirror 6`, Artesanía Tipográfica, Autoguardado Seguro y Resolución de Conflictos

> **Cumplimiento SDD (Fase 5):** Cada tarea es una unidad verificable en aislamiento con anclas `REQ-*`, rutas ancladas en `plan.md`, criterios de aceptación citados **textualmente** desde `docs/specs/etapa-2/spec.md` y comando de verificación nombrado.

---

## Grafo de Dependencias (DAG)

`T-201` (EditorSettings + AppError) → `T-204`
`T-202` (`read_sheet` + YAML prefix + `hash_hex`) → `T-203` (`save_sheet` + conflictos) → `T-204` (Comandos IPC + capabilities + bindings + docs) → `T-205` (Paquetes CM6 + `clioBridge` + `appStore` + `editorStore`)
`T-205` → `T-206` (`markdownXl.ts`), `T-207` (`smartTypography.ts`), `T-208` (`typewriterFocus.ts`), `T-209` (`searchAndVim.ts`)
`T-206`, `T-207`, `T-208`, `T-209` → `T-210` (`EditorCanvas.tsx` + `EditorStage.tsx` + píldora + estilos) → `T-211` (`CommandPalette.tsx` + persistencia `Ctrl+K`), `T-212` (`UnsavedCloseDialog.tsx` + `TitleBar` + `AppShell` + `Ctrl+S`) → `T-213` (Fixture 100k palabras + Playwright E2E)

---

## Tareas Verificables (`T-201` a `T-213`)

### `T-201` — Extender `UserSettings`/`SettingsPatch` con `EditorSettings` retrocompatible y activar `ConcurrentConflict` en `AppError`
- **Requirement anchors:** `REQ-205`, `REQ-206`, `REQ-208`, `REQ-212`
- **Slice type:** `horizontal` (define contratos de configuración y error consumidos por backend y frontend).
- **Independently verifiable:** `sí` — `cargo test --manifest-path clio/src-tauri/Cargo.toml` ejecutando `settings_store_deserializes_legacy_stage1_without_editor_field` y verificando `AppError::concurrent_conflict()`.
- **Dependencies:** *(ninguna)*
- **Acceptance criteria:**
  - `AC-208`: «Lectura sin error de archivos de configuración previos de Etapa 0/1, persistencia verificada tras reinicio y preservación exacta de la selección/cursor al cambiar preferencias en vivo.»
- **Files affected:**
  - `clio/src-tauri/src/models/settings.rs`
  - `clio/src-tauri/src/services/settings_store.rs`
  - `clio/src-tauri/src/error.rs`
  - `docs/error-taxonomy.md`

---

### `T-202` — Implementar extracción de prefijo YAML crudo, `hash_hex` y `WorkspaceService::read_sheet`
- **Requirement anchors:** `REQ-201`, `REQ-202`
- **Slice type:** `vertical` (entrega lectura completa de hoja editable con huella SHA-256 y bandera `read_only` ante YAML malformado).
- **Independently verifiable:** `sí` — `cargo test --manifest-path clio/src-tauri/Cargo.toml` ejecutando `sheet_read_isolates_yaml_and_returns_disk_hash`.
- **Dependencies:** *(ninguna)*
- **Acceptance criteria:**
  - `AC-201`: «Apertura verificada de hojas con YAML válido y sin YAML mostrando exclusivamente el cuerpo Markdown en el lienzo editable y registrando la huella de integridad base.»
  - `AC-202`: «Prueba automatizada verificando estado de solo lectura en el lienzo, visibilidad del aviso de reparación de YAML y preservación byte a byte del archivo en disco.»
- **Files affected:**
  - `clio/src-tauri/src/models/workspace.rs`
  - `clio/src-tauri/src/services/markdown_parser.rs`
  - `clio/src-tauri/src/services/write_fingerprints.rs`
  - `clio/src-tauri/src/services/workspace_service.rs`

---

### `T-203` — Implementar `WorkspaceService::save_sheet` atómico con preservación de YAML, supresión de eco y resolución no destructiva de conflictos
- **Requirement anchors:** `REQ-202`, `REQ-210`, `REQ-212`, `REQ-213`
- **Slice type:** `vertical` (entrega el motor completo de guardado seguro y rescate de hoja gemela en disco).
- **Independently verifiable:** `sí` — `cargo test --manifest-path clio/src-tauri/Cargo.toml` ejecutando `sheet_save_rejects_malformed_frontmatter`, `sheet_save_preserves_unknown_yaml_and_suppresses_echo` y `sheet_save_resolves_concurrent_conflict_with_sibling_file`.
- **Dependencies:** `T-201`, `T-202`
- **Acceptance criteria:**
  - `AC-210`: «Pruebas automatizadas verificando debounce de 800 ms, flush inmediato al cambiar de hoja/`Ctrl+S`/blur, diálogo de confirmación al cerrar con cambios pendientes, preservación exacta de YAML original y ausencia de recarga espuria del cursor tras el guardado.»
  - `AC-212`: «Prueba automatizada del escenario de dos dispositivos verificando cero pérdida de palabras de ambas versiones, creación atómica de la hoja gemela con nombre único, actualización de huella y emisión de notificación discreta.»
- **Files affected:**
  - `clio/src-tauri/Cargo.toml`
  - `clio/src-tauri/src/models/workspace.rs`
  - `clio/src-tauri/src/services/workspace_service.rs`

---

### `T-204` — Exponer comandos IPC `sheet_read`, `sheet_save` y evento `fs://conflict-resolved`, capabilities y bindings TS
- **Requirement anchors:** `REQ-201`, `REQ-210`, `REQ-212`
- **Slice type:** `vertical` (conecta los servicios Rust a la frontera IPC tipada Tauri v2 + `tauri-specta`).
- **Independently verifiable:** `sí` — `cargo test --manifest-path clio/src-tauri/Cargo.toml` + `cargo clippy --manifest-path clio/src-tauri/Cargo.toml --all-targets -- -D warnings` verificando exportación de `sheetRead`, `sheetSave` y `conflictResolvedEvent` en `clio/src/ipc/bindings.ts`.
- **Dependencies:** `T-201`, `T-203`
- **Acceptance criteria:**
  - `AC-201`: «Apertura verificada de hojas con YAML válido y sin YAML mostrando exclusivamente el cuerpo Markdown en el lienzo editable y registrando la huella de integridad base.»
  - `AC-212`: «Prueba automatizada del escenario de dos dispositivos verificando cero pérdida de palabras de ambas versiones, creación atómica de la hoja gemela con nombre único, actualización de huella y emisión de notificación discreta.»
- **Files affected:**
  - `clio/src-tauri/src/commands/workspace.rs`
  - `clio/src-tauri/src/lib.rs`
  - `clio/src-tauri/build.rs`
  - `clio/src-tauri/capabilities/default.json`
  - `clio/src/ipc/bindings.ts`
  - `docs/contracts/ipc.md`

---

### `T-205` — Instalar paquetes CodeMirror 6, extender `clioBridge` y `appStore`, y crear `editorStore` con cola secuencial y reconciliación
- **Requirement anchors:** `REQ-201`, `REQ-208`, `REQ-209`, `REQ-210`, `REQ-211`, `REQ-212`, `REQ-213`
- **Slice type:** `vertical` (entrega el puente tipado, las preferencias reactivas y la máquina de estados de autoguardado/conflictos/recarga externa).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `external-reload-clean-sheet.test.tsx`, `conflict-notification.test.tsx` y `save-error-recovery.test.tsx`.
- **Dependencies:** `T-204`
- **Acceptance criteria:**
  - `AC-211`: «Prueba automatizada simulando modificación externa sobre una hoja limpia verificando actualización del cuerpo en el lienzo, actualización de la huella base y ausencia de falsos conflictos.»
  - `AC-212`: «Prueba automatizada del escenario de dos dispositivos verificando cero pérdida de palabras de ambas versiones, creación atómica de la hoja gemela con nombre único, actualización de huella y emisión de notificación discreta.»
  - `AC-213`: «Prueba automatizada inyectando fallo de escritura verificando preservación total del borrador en memoria, estado de error recuperable visible y persistencia completa al reintentar.»
- **Files affected:**
  - `clio/package.json`
  - `clio/src/bridge/clioBridge.ts`
  - `clio/src/store/appStore.ts`
  - `clio/src/store/workspaceStore.ts`
  - `clio/src/store/editorStore.ts`
  - `clio/src/__tests__/external-reload-clean-sheet.test.tsx`
  - `clio/src/__tests__/conflict-notification.test.tsx`
  - `clio/src/__tests__/save-error-recovery.test.tsx`

---

### `T-206` — Implementar extensión `markdownXl.ts` (decoraciones híbridas amigables + cajas *LitRPG*)
- **Requirement anchors:** `REQ-203`, `REQ-204`
- **Slice type:** `vertical` (entrega el motor de decoraciones visuales sobre `@lezer/markdown` verificable sobre un `EditorView` aislado).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `markdown-xl-decorations.test.ts`.
- **Dependencies:** `T-205`
- **Acceptance criteria:**
  - `AC-203`: «Verificación automatizada de decoraciones visuales en líneas inactivas frente a la línea activa y comprobación de cero caracteres espurios o marcas de interfaz en el archivo guardado.»
- **Files affected:**
  - `clio/src/editor/extensions/markdownXl.ts`
  - `clio/src/__tests__/markdown-xl-decorations.test.ts`

---

### `T-207` — Implementar extensión `smartTypography.ts` (comillas por idioma, `--`→`—`, `...`→`…`, `[[`→bloque cercado Markdown, `Ctrl+Z`, IME)
- **Requirement anchors:** `REQ-204`
- **Slice type:** `vertical` (porta la artesanía tipográfica de NEO sobre `EditorView.inputHandler` con pruebas directas de transacciones).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `smart-typography-and-litrpg.test.ts`.
- **Dependencies:** `T-205`
- **Acceptance criteria:**
  - `AC-204`: «Cobertura automatizada de comillas por idioma, guion doble a raya, elipsis, conversión de `[[` a bloque cercado Markdown estándar estilizado, reversión limpia con deshacer e inmunidad ante pegado y composición IME.»
- **Files affected:**
  - `clio/src/editor/extensions/smartTypography.ts`
  - `clio/src/__tests__/smart-typography-and-litrpg.test.ts`

---

### `T-208` — Implementar extensión `typewriterFocus.ts` (*Typewriter Scrolling* y *Focus Mode* off/párrafo/oración)
- **Requirement anchors:** `REQ-205`
- **Slice type:** `vertical` (entrega las decoraciones de foco por párrafo/oración y centrado vertical configurables por `Compartment`).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `typewriter-focus-and-fade.test.tsx`.
- **Dependencies:** `T-205`
- **Acceptance criteria:**
  - `AC-205`: «Verificación observable de clases/estados activos para *Typewriter*, *Focus Mode* (desactivado, párrafo y oración), los tres anchos de página y la transición de atenuación de interfaz al escribir.»
- **Files affected:**
  - `clio/src/editor/extensions/typewriterFocus.ts`
  - `clio/src/__tests__/typewriter-focus-and-fade.test.tsx`

---

### `T-209` — Implementar extensión `searchAndVim.ts` (`@codemirror/search` y `@replit/codemirror-vim` en `Compartment`)
- **Requirement anchors:** `REQ-206`, `REQ-207`
- **Slice type:** `vertical` (entrega búsqueda/reemplazo local y modo modal Vim conmutable en caliente).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `vim-mode-compartment.test.tsx` y `editor-search-replace.test.tsx`.
- **Dependencies:** `T-205`
- **Acceptance criteria:**
  - `AC-206`: «Prueba automatizada activando modo Vim, verificando transición entre modo normal e inserción, edición modal básica y coexistencia con `Ctrl+K`.»
  - `AC-207`: «Prueba automatizada de búsqueda, navegación de coincidencias, reemplazo individual/masivo y verificación de texto limpio en disco.»
- **Files affected:**
  - `clio/src/editor/extensions/searchAndVim.ts`
  - `clio/src/__tests__/vim-mode-compartment.test.tsx`
  - `clio/src/__tests__/editor-search-replace.test.tsx`

---

### `T-210` — Construir `EditorCanvas.tsx` e integrarlo en `EditorStage.tsx` con solo lectura YAML malformado, píldora de estado y tokens CSS
- **Requirement anchors:** `REQ-201`, `REQ-202`, `REQ-203`, `REQ-205`, `REQ-209`, `REQ-211`, `REQ-213`
- **Slice type:** `vertical` (ensambla el lienzo imperativo aislado, el banner de solo lectura para YAML corrupto y la píldora de palabras/guardado).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `editor-readonly-malformed-yaml.test.tsx` y `editor-status-pill.test.tsx`.
- **Dependencies:** `T-206`, `T-207`, `T-208`, `T-209`
- **Acceptance criteria:**
  - `AC-202`: «Prueba automatizada verificando estado de solo lectura en el lienzo, visibilidad del aviso de reparación de YAML y preservación byte a byte del archivo en disco.»
  - `AC-209`: «Verificación del incremento inmediato del contador tabular al teclear y de las transiciones visuales de estado de guardado (`guardado` → `guardando` → `guardado` / `error`).»
- **Files affected:**
  - `clio/src/editor/EditorCanvas.tsx`
  - `clio/src/components/shell/EditorStage.tsx`
  - `clio/src/styles/tokens.css`
  - `clio/src/__tests__/editor-readonly-malformed-yaml.test.tsx`
  - `clio/src/__tests__/editor-status-pill.test.tsx`

---

### `T-211` — Integrar conmutadores de preferencias de escritura en `CommandPalette.tsx` (`Ctrl+K`) y desvanecimiento periférico en `TitleBar.tsx`
- **Requirement anchors:** `REQ-205`, `REQ-206`, `REQ-208`
- **Slice type:** `vertical` (conecta los comandos del editor a `Ctrl+K` con reconfiguración instantánea sin perder cursor y desvanecimiento al teclear).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `editor-preferences-palette.test.tsx`.
- **Dependencies:** `T-210`
- **Acceptance criteria:**
  - `AC-208`: «Lectura sin error de archivos de configuración previos de Etapa 0/1, persistencia verificada tras reinicio y preservación exacta de la selección/cursor al cambiar preferencias en vivo.»
- **Files affected:**
  - `clio/src/components/command/CommandPalette.tsx`
  - `clio/src/components/shell/TitleBar.tsx`
  - `clio/src/i18n/locales/en.json`
  - `clio/src/i18n/locales/es.json`
  - `clio/src/__tests__/editor-preferences-palette.test.tsx`

---

### `T-212` — Implementar `Ctrl+S` (flush inmediato), `window.blur` y diálogo `UnsavedCloseDialog.tsx` al cerrar con cambios pendientes
- **Requirement anchors:** `REQ-210`
- **Slice type:** `vertical` (completa las garantías de guardado por atajo, pérdida de foco y confirmación explícita antes de cerrar).
- **Independently verifiable:** `sí` — `npm test` (Vitest) en `clio/` ejecutando `autosave-flush-and-close-dialog.test.tsx`.
- **Dependencies:** `T-210`
- **Acceptance criteria:**
  - `AC-210`: «Pruebas automatizadas verificando debounce de 800 ms, flush inmediato al cambiar de hoja/`Ctrl+S`/blur, diálogo de confirmación al cerrar con cambios pendientes, preservación exacta de YAML original y ausencia de recarga espuria del cursor tras el guardado.»
- **Files affected:**
  - `clio/src/components/shell/UnsavedCloseDialog.tsx`
  - `clio/src/components/shell/AppShell.tsx`
  - `clio/src/components/shell/TitleBar.tsx`
  - `clio/src/lib/shortcuts.ts`
  - `clio/src/__tests__/autosave-flush-and-close-dialog.test.tsx`

---

### `T-213` — Verificación de rendimiento en 100,000 palabras y suite E2E Playwright de Etapa 2
- **Requirement anchors:** `REQ-214`
- **Slice type:** `vertical` (valida el criterio de rendimiento en manuscritos extensos y el flujo integrado de principio a fin).
- **Independently verifiable:** `sí` — `npm test` (`large-document-100k-words.test.ts`) + `npm run test:e2e` (`clio/e2e/stage2-editor.spec.ts`).
- **Dependencies:** `T-211`, `T-212`
- **Acceptance criteria:**
  - `AC-214`: «Verificación automatizada sobre fixture de 100,000 palabras (carga y edición sin bloqueo) y suite verde cubriendo los casos borde críticos de tipografía, rayas, typewriter y conflictos del Lote 2.»
- **Files affected:**
  - `clio/src/__tests__/large-document-100k-words.test.ts`
  - `clio/e2e/stage2-editor.spec.ts`

---

## Checklist de Salida de Fase 5

- [x] Todos los requisitos (`REQ-201` a `REQ-214`) están cubiertos por al menos una tarea con su ancla.
- [x] Ninguna tarea carece de `Requirement anchors`.
- [x] Cada tarea cuenta con mecanismo de verificación independiente nombrado.
- [x] Las dependencias forman un grafo acíclico (DAG) basado únicamente en orden de construcción.
- [x] Todas las rutas en `Files affected` existen en el repositorio o están declaradas en `plan.md`.
- [x] Todos los `Acceptance criteria` están citados textualmente desde `docs/specs/etapa-2/spec.md`.
