# Desglose de Tareas — Etapa 9: Barra de Menús Homologada, Preferencias (`Ctrl+,`), Cero Spanglish y Paleta Guiada

> **Estado:** ✅ Completada (Iteración 9 — Tareas `T-901` a `T-909` verificadas; Gate Fase 7 en [iteration-9.md](../../reports/iteration-9.md)).
> **Regla de granularidad (Fase 5.2):** Cada tarea entrega valor verificable de forma independiente (<= 3 aserciones por tarea) y cita textualmente su criterio de aceptación desde [`docs/specs/etapa-9/spec.md`](spec.md).
> **Regla estricta Rust (`AGENTS.md §4`):** Toda ejecución de pruebas Rust usa siempre `cargo test --manifest-path src-tauri/Cargo.toml`.

---

## Resumen de Planificación (Etapa 9)

| Tarea | Requisitos (`REQ-*`) | Estado |
| :--- | :--- | :--- |
| `T-901` | `REQ-902`, `REQ-903`, `REQ-906`, `REQ-907` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-902` | `REQ-901`, `REQ-907` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-903` | `REQ-901`, `REQ-902` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-904` | `REQ-903`, `REQ-905` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-905` | `REQ-904`, `REQ-905` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-906` | `REQ-906`, `REQ-902` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-907` | `REQ-907`, `REQ-902` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-908` | `REQ-904`, `REQ-905`, `REQ-902` | ✅ Completada (`RED → GREEN`, Vitest) |
| `T-909` | `REQ-901`–`REQ-907` | ✅ Completada (Gate Fase 7: 54/54 Rust, 87/87 Vitest, 6/6 auditorías) |

---

## T-901 — Catálogo único de atajos, enlaces globales (`Ctrl+,`, `F1`, `Ctrl+O`) y flags modales en `appStore`
- **Requirement anchors:** `REQ-902`, `REQ-903`, `REQ-906`, `REQ-907`
- **Slice type:** `horizontal` — *Justificación:* Establece la fuente única de verdad para todos los atajos multiplataforma (`Ctrl` vs `Cmd`) consumida por barra de menús, paleta, tooltips y ayuda `F1`, evitando colisiones con atajos de edición del sistema operativo.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/shortcutsCatalogStage9.test.ts`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "Cero discrepancias entre los atajos mostrados en la barra de menús, paleta de comandos, tooltips y hoja de referencia rápida, verificadas por prueba automatizada." (`AC-902`)
- **Files affected:**
  - `src/lib/shortcutsCatalog.ts` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §3.2]`)*
  - `src/lib/shortcuts.ts` (`[repo: src/lib/shortcuts.ts:35-134]`)
  - `src/store/appStore.ts` (`[repo: src/store/appStore.ts:39-81]`)
  - `src/__tests__/shortcutsCatalogStage9.test.ts` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-902 — Acciones de edición, formato Markdown y restauración de foco en `EditorCanvas`
- **Requirement anchors:** `REQ-901`, `REQ-907`
- **Slice type:** `horizontal` — *Justificación:* Expone en `editorActions` las operaciones reales de menú (`undo`, `redo`, `openFindInSheet`, `pastePlainText`, encabezados `H1`–`H6`, formato en línea, listas, bloques, inserciones y `focusEditor`) ejecutables sobre CodeMirror 6 con retorno seguro si no hay hoja activa.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/editorActionsStage9.test.ts`
- **Dependencies:** Ninguna
- **Acceptance criteria (textual de `spec.md`):**
  > "La barra de menús en segunda franja no colisiona con los controles de ventana ni trunca etiquetas, y los 6 menús top-level operan con un solo clic, flechas (`←`/`→`/`↑`/`↓`), `Enter` y `Escape`." (`AC-901`)
  > "El modal de ayuda muestra todas las categorías de sintaxis y atajos actuales en el idioma activo y restaura el foco al cerrarse." (`AC-907`)
- **Files affected:**
  - `src/editor/editorActions.ts` (`[repo: src/editor/editorActions.ts:1-41]`)
  - `src/editor/EditorCanvas.tsx` (`[repo: src/editor/EditorCanvas.tsx:65-160]`)
  - `src/__tests__/editorActionsStage9.test.ts` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-903 — Barra de menús homologada en segunda franja dedicada (`Archivo`, `Edición`, `Marcado`, `Visualización`, `Proyecto`, `Ayuda`)
- **Requirement anchors:** `REQ-901`, `REQ-902`
- **Slice type:** `vertical` — *Justificación:* Integra `<MenuBar />` debajo de `<TitleBar />` con navegación completa por teclado, atajos alineados desde `shortcutsCatalog`, estados deshabilitados sin hoja/carpeta editable y cero ítems fantasma de etapas futuras.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/menuBarStage9.test.tsx`
- **Dependencies:** `T-901`, `T-902`
- **Acceptance criteria (textual de `spec.md`):**
  > "La barra de menús en segunda franja no colisiona con los controles de ventana ni trunca etiquetas, y los 6 menús top-level operan con un solo clic, flechas (`←`/`→`/`↑`/`↓`), `Enter` y `Escape`." (`AC-901`)
  > "Cero discrepancias entre los atajos mostrados en la barra de menús, paleta de comandos, tooltips y hoja de referencia rápida, verificadas por prueba automatizada." (`AC-902`)
- **Files affected:**
  - `src/components/shell/MenuBar.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §2, §4.1]`)*
  - `src/components/shell/AppShell.tsx` (`[repo: src/components/shell/AppShell.tsx]`)
  - `src/components/shell/TitleBar.tsx` (`[repo: src/components/shell/TitleBar.tsx:24-80]`)
  - `src/__tests__/menuBarStage9.test.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-904 — Ventana modal de Preferencias (`Ctrl+,`) organizada por pestañas y con persistencia atómica
- **Requirement anchors:** `REQ-903`, `REQ-905`
- **Slice type:** `vertical` — *Justificación:* Entrega el modal accesible por teclado con pestañas (*General e Idioma*, *Apariencia y Tipografía*, *Editor*, *Respaldos y Sesión*), cambio en vivo de los 19 idiomas, persistencia vía `settings_update` y aviso no bloqueante ante error de disco.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/preferencesModalStage9.test.tsx`
- **Dependencies:** `T-901`
- **Acceptance criteria (textual de `spec.md`):**
  > "La ventana de Preferencias se abre en `< 100 ms`, permite navegar sus pestañas con teclado, guarda los cambios de forma atómica y refleja el cambio de idioma en toda la aplicación sin recargar la ventana." (`AC-903`)
  > "El cambio de idioma actualiza instantáneamente el 100 % de los componentes montados en pantalla y formatos numéricos en pruebas automatizadas." (`AC-905`)
- **Files affected:**
  - `src/components/preferences/PreferencesModal.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §2, §4.2]`)*
  - `src/components/shell/AppShell.tsx` (`[repo: src/components/shell/AppShell.tsx]`)
  - `src/store/appStore.ts` (`[repo: src/store/appStore.ts:39-81]`)
  - `src/__tests__/preferencesModalStage9.test.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (reutiliza el comando `v1` existente `settings_update` en `[repo: src/bridge/clioBridge.ts:490-520]`, sin comandos nuevos) · ¿Requiere `spawn_blocking`? `ya implementado en services/settings_store.rs` · ¿Actualiza capability? `no`

---

## T-905 — Cobertura 100 % `i18n`, términos naturales, eliminación de `NEO` y reactividad inmediata en UI + CM6
- **Requirement anchors:** `REQ-904`, `REQ-905`
- **Slice type:** `vertical` — *Justificación:* Traduce todas las claves activas en `es` y `en`, sustituye la jerga opaca (*Corkboard/Glue/Darlings/Snapshots*) y cadenas `About NEO`/`Quit NEO` por términos naturales, conecta todos los paneles/modales montados a `locale` y actualiza las comillas de `smartTypographyExtension`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/i18nReactivityStage9.test.tsx`
- **Dependencies:** `T-903`, `T-904`
- **Acceptance criteria (textual de `spec.md`):**
  > "Una auditoría automatizada de cobertura `i18n` sobre todos los textos visibles de la interfaz pasa con **0 claves faltantes en Español e Inglés**, **0 cadenas legadas «About NEO» / «Quit NEO»** y **0 ocurrencias visibles de jerga opaca «Glue» / «Darlings» / «Corkboard»**." (`AC-904`)
  > "El cambio de idioma actualiza instantáneamente el 100 % de los componentes montados en pantalla y formatos numéricos en pruebas automatizadas." (`AC-905`)
- **Files affected:**
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:1-339]`)
  - `src/i18n/locales/en.json` (`[repo: src/i18n/locales/en.json]`)
  - `src/i18n/locales/es.json` (`[repo: src/i18n/locales/es.json]`)
  - `src/i18n/locales/*.json` *(limpieza de cadenas `About NEO` / `Quit NEO` en el resto de locales)*
  - `src/editor/extensions/smartTypography.ts` (`[repo: src/editor/extensions/smartTypography.ts:40-170]`)
  - `src/editor/EditorCanvas.tsx` (`[repo: src/editor/EditorCanvas.tsx:215-235]`)
  - `src/editor/GlueSheetEditor.tsx` (`[repo: src/editor/GlueSheetEditor.tsx:195-210]`)
  - Componentes UI montados (`LibrarySidebar.tsx`, `SheetListPane.tsx`, `CorkboardView.tsx`, `InspectorDrawer.tsx`, `DarlingsPane.tsx`, `GlueEditorStack.tsx`, `QuickExportPopover.tsx`, `UnsavedCloseDialog.tsx`, `SmartFilterModal.tsx`, `SnapshotDiffModal.tsx`, `SpellcheckBar.tsx`, `BookshelfOverlay.tsx`)
  - `src/__tests__/i18nReactivityStage9.test.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-906 — Paleta rápida (`Ctrl+K` / `Ctrl+O`) guiada con subtítulos claros y búsqueda de documentos
- **Requirement anchors:** `REQ-906`, `REQ-902`
- **Slice type:** `vertical` — *Justificación:* Rediseña la paleta para mostrar título natural + descripción breve en lenguaje humano, atajos homologados del catálogo único, búsqueda difusa de hojas y carpetas en todas las raíces montadas y estado vacío con recuperación.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/commandPaletteStage9.test.tsx`
- **Dependencies:** `T-901`, `T-902`
- **Acceptance criteria (textual de `spec.md`):**
  > "Todo comando en `Ctrl+K` posee título localizado con términos naturales y descripción breve comprensible, y escribir el título parcial de cualquier hoja indexada permite abrirla con `Enter`." (`AC-906`)
  > "Cero discrepancias entre los atajos mostrados en la barra de menús, paleta de comandos, tooltips y hoja de referencia rápida, verificadas por prueba automatizada." (`AC-902`)
- **Files affected:**
  - `src/components/command/CommandPalette.tsx` (`[repo: src/components/command/CommandPalette.tsx]`)
  - `src/i18n/index.ts` (`[repo: src/i18n/index.ts:1-339]`)
  - `src/__tests__/commandPaletteStage9.test.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-907 — Modal de Referencia Rápida (`F1`), Acerca de Clio y restauración de foco al editor
- **Requirement anchors:** `REQ-907`, `REQ-902`
- **Slice type:** `vertical` — *Justificación:* Provee la guía interactiva de sintaxis Markdown y atajos vigentes en el idioma activo, además del diálogo Acerca de Clio, devolviendo el foco exacto al editor activo al cerrarse con `Escape`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/quickReferenceStage9.test.tsx`
- **Dependencies:** `T-901`, `T-902`
- **Acceptance criteria (textual de `spec.md`):**
  > "El modal de ayuda muestra todas las categorías de sintaxis y atajos actuales en el idioma activo y restaura el foco al cerrarse." (`AC-907`)
  > "Cero discrepancias entre los atajos mostrados en la barra de menús, paleta de comandos, tooltips y hoja de referencia rápida, verificadas por prueba automatizada." (`AC-902`)
- **Files affected:**
  - `src/components/help/QuickReferenceModal.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §2, §4.5]`)*
  - `src/components/shell/AppShell.tsx` (`[repo: src/components/shell/AppShell.tsx]`)
  - `src/__tests__/quickReferenceStage9.test.tsx` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-908 — Auditoría automatizada de cobertura `i18n`, cero jerga opaca y alineación de pruebas heredadas
- **Requirement anchors:** `REQ-904`, `REQ-905`, `REQ-902`
- **Slice type:** `horizontal` — *Justificación:* Garantiza mediante prueba automatizada permanente que no existan claves sin traducir en `es`/`en`, cadenas `About NEO`/`Quit NEO`, jerga opaca visible ni discrepancias de atajos, alineando aserciones de texto en pruebas previas si mostraban términos antiguos.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx vitest run src/__tests__/i18nCoverageStage9.test.ts` y `npm test`
- **Dependencies:** `T-903`, `T-904`, `T-905`, `T-906`, `T-907`
- **Acceptance criteria (textual de `spec.md`):**
  > "Una auditoría automatizada de cobertura `i18n` sobre todos los textos visibles de la interfaz pasa con **0 claves faltantes en Español e Inglés**, **0 cadenas legadas «About NEO» / «Quit NEO»** y **0 ocurrencias visibles de jerga opaca «Glue» / «Darlings» / «Corkboard»**." (`AC-904`)
  > "Cero discrepancias entre los atajos mostrados en la barra de menús, paleta de comandos, tooltips y hoja de referencia rápida, verificadas por prueba automatizada." (`AC-902`)
- **Files affected:**
  - `src/__tests__/i18nCoverageStage9.test.ts` *(nuevo — `[contrato: docs/specs/etapa-9/plan.md §5]`)*
  - Pruebas heredadas de Etapas 3–6 que afirmen texto visible literal de jerga reemplazada (`[contrato: docs/specs/etapa-9/plan.md §7]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`

---

## T-909 — Gate de Validación Fase 7, Cierre Fase 8 y preparación de Checkpoint Manual de UI #1
- **Requirement anchors:** `REQ-901`, `REQ-902`, `REQ-903`, `REQ-904`, `REQ-905`, `REQ-906`, `REQ-907`
- **Slice type:** `horizontal` — *Justificación:* Ejecuta la suite completa Rust/Frontend y las auditorías transversales, liquida `DEBT-007` y `DEBT-008`, y documenta el informe de cierre `iteration-9.md` dejando listo el **Checkpoint Manual de UI #1**.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `npm run typecheck`, `npm test`, `npm run build`
- **Dependencies:** `T-908`
- **Acceptance criteria (textual de `spec.md`):**
  > "Cobertura `100 %` de los criterios `AC-901` a `AC-907` verificados con evidencia en `docs/reports/iteration-9.md`, cero fallos en backend Rust y frontend Web, y actualización de `DEBT-007` y `DEBT-008` a estado `PAGADA`." *(Síntesis Gate Fase 7–8)*
- **Files affected:**
  - `docs/reports/iteration-9.md` *(nuevo)*
  - `docs/debt-register.md` (`[repo: docs/debt-register.md:25-26]`)
  - `docs/roadmap-v1.1.md` (`[repo: docs/roadmap-v1.1.md:40-59,119]`)
  - `docs/specs/README.md` (`[repo: docs/specs/README.md:37]`)
  - `docs/specs/etapa-9/plan.md` y `docs/specs/etapa-9/tasks.md`
  - `CHANGELOG.md`
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no` · **Regla estricta Rust:** ejecutar exactamente `cargo test --manifest-path src-tauri/Cargo.toml`
