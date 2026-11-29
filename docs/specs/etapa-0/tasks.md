# Desglose de Tareas — Etapa 0: Cascarón Interactivo de Escritorio, Preferencias Base e Idiomas

> **Cumplimiento SDD (Fase 5):** Cada tarea es una unidad de verificación independiente con **1 único criterio de aceptación citado textualmente desde `docs/specs/etapa-0/spec.md`**, **1 mecanismo de verificación nombrado**, máximo 3 aserciones independientes y a lo sumo 1 contrato público modificado.

---

## T-001 — Esqueleto `clio/` (Tauri v2 + React 19 + Tailwind v4), ventana sin bordes `1024×640` y capability base
- **Requirement anchors:** `REQ-002`
- **Slice type:** `horizontal` — *Justificación:* Crea el contenedor compilable (`Cargo.toml` + `package.json` + `tauri.conf.json` + `capabilities/default.json`) indispensable para ejecutar `cargo test` y `vitest` en todas las tareas siguientes.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml tauri_config_enforces_min_1024x640_and_frameless` (3 aserciones: `minWidth == 1024`, `minHeight == 640`, `decorations == false`).
- **Dependencies:** Ninguna.
- **Acceptance criteria (textual de `spec.md` — `AC-002`):**
  > "Imposibilidad de redimensionar la ventana por debajo de `1024 × 640 px` y ausencia de rupturas o desbordamientos horizontales en `1024 px`, `1440 px` y `1920 px`."
- **Files affected:**
  - `clio/package.json` (`[contrato: §2.2]`)
  - `clio/tsconfig.json` (`[contrato: §2.2]`)
  - `clio/vite.config.ts` (`[contrato: §2.2]`)
  - `clio/index.html` (`[contrato: §2.2]`)
  - `clio/src/main.tsx` (`[contrato: §2.2]`)
  - `clio/src-tauri/Cargo.toml` (`[contrato: §2.1]`)
  - `clio/src-tauri/build.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/tauri.conf.json` (`[contrato: §2.1]`)
  - `clio/src-tauri/capabilities/default.json` (`[contrato: §3.4]`)
  - `clio/src-tauri/src/lib.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/main.rs` (`[contrato: §2.1]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `sí` (`default.json` inicial aprobada en `D-01`).

---

## T-002 — Modelos `UserSettings`, `AppError`, detector BCP-47 y recuperación silenciosa ante configuración ausente o corrupta
- **Requirement anchors:** `REQ-012`
- **Slice type:** `vertical` — *Justificación:* Entrega de extremo a extremo en dominio/almacenamiento la lectura tolerante a fallos con cadena `settings.json → settings.json.bak → defaults` sin pánicos.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml settings_store_recovers_silently_from_missing_or_corrupt_json_and_uses_bak_when_valid` (3 aserciones: archivo ausente carga defaults `Light`; JSON truncado sin `.bak` carga defaults con `recovered = true`; JSON truncado con `.bak` válido restaura `.bak`).
- **Dependencies:** `T-001`
- **Acceptance criteria (textual de `spec.md` — `AC-012`):**
  > "Prueba automatizada con archivo inexistente y con contenido corrupto demostrando arranque exitoso con valores por defecto y cero pánicos o bloqueos."
- **Files affected:**
  - `clio/src-tauri/src/error.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/models/mod.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/models/settings.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/mod.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/locale_detector.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/services/settings_store.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/lib.rs` (`[contrato: §2.1]`)
  - `docs/error-taxonomy.md` (`[repo: docs/error-taxonomy.md:20-37]` — pasa `InvalidPath`, `PermissionDenied`, `AtomicWriteFailed`, `Internal` a `ACTIVO`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (aún sin comando público) · ¿Requiere `spawn_blocking`? `no` (servicio síncrono puro llamado luego desde `spawn_blocking`) · ¿Actualiza capability? `no`.

---

## T-003 — Escritura atómica durable de preferencias y comando IPC `settings_update` (`v1`)
- **Requirement anchors:** `REQ-011`
- **Slice type:** `vertical` — *Justificación:* Conecta la persistencia atómica (`NamedTempFile` + `sync_all` + `.bak`) más `tauri-plugin-window-state` con el primer contrato IPC público `settings_update` y sus tipos TS autogenerados.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml settings_store_persists_and_reloads_theme_locale_and_layout_atomically` (3 aserciones: parche de `theme`/`ui_language`/`layout` persiste tras nueva instancia; genera `.bak` previo válido; exporta binding TS sin diff).
- **Dependencies:** `T-002`
- **Acceptance criteria (textual de `spec.md` — `AC-011`):**
  > "Persistencia verificada tras cierre y reapertura para tema, idioma, visibilidad de paneles y dimensiones de ventana."
- **Files affected:**
  - `clio/src-tauri/src/services/settings_store.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/mod.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/src/commands/app.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/src/lib.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/capabilities/default.json` (`[contrato: §3.4]`)
  - `clio/src/ipc/bindings.ts` (`[contrato: §2.2]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — registra `settings_update` en Contratos Activos)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`settings_update`) · ¿Requiere `spawn_blocking`? `sí` (escritura `NamedTempFile` + `sync_all` en disco) · ¿Actualiza capability? `sí`.

---

## T-004 — Comando IPC `app_bootstrap` (`v1`), cliente único `clioBridge.ts` e hidratación asíncrona inicial
- **Requirement anchors:** `REQ-001`
- **Slice type:** `vertical` — *Justificación:* Entrega el flujo completo de arranque asíncrono Rust → `tauri-specta` → `clioBridge` → hidratación inicial en `< 500 ms` sin llamadas síncronas.
- **Independently verifiable:** `sí` — *Mecanismo:* `cargo test --manifest-path clio/src-tauri/Cargo.toml bootstrap_returns_hydrated_payload_under_budget` (3 aserciones: latencia de resolución `< 50 ms` en backend dejando margen holgado `< 500 ms`; lista los 19 idiomas; exporta `appBootstrap` en `bindings.ts`).
- **Dependencies:** `T-003`
- **Acceptance criteria (textual de `spec.md` — `AC-001`):**
  > "Medición desde el inicio del proceso hasta el primer renderizado interactivo completo `< 500 ms` y cero llamadas síncronas bloqueantes entre interfaz y núcleo nativo."
- **Files affected:**
  - `clio/src-tauri/src/commands/app.rs` (`[contrato: §3.1]`)
  - `clio/src-tauri/src/lib.rs` (`[contrato: §2.1]`)
  - `clio/src-tauri/capabilities/default.json` (`[contrato: §3.4]`)
  - `clio/src/ipc/bindings.ts` (`[contrato: §2.2]`)
  - `clio/src/bridge/clioBridge.ts` (`[contrato: §2.2]`)
  - `docs/contracts/ipc.md` (`[repo: docs/contracts/ipc.md:25]` — registra `app_bootstrap` en Contratos Activos)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí` (`app_bootstrap`) · ¿Requiere `spawn_blocking`? `sí` (lectura inicial de `settings.json` en disco) · ¿Actualiza capability? `sí`.

---

## T-005 — Transferencia de los 19 catálogos de idioma a `clio/src/i18n/` y motor con respaldo `regional → base → en`
- **Requirement anchors:** `REQ-010`
- **Slice type:** `vertical` — *Justificación:* Migra los 19 JSON reales de `neo/locales/`, incorpora las etiquetas del cascarón de 3 paneles y entrega traducción reactiva en caliente sin reiniciar proceso.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/i18n.test.ts` (3 aserciones: los 19 catálogos cargan con `_meta.name` válido; clave ausente en `fr-CA` cae a `fr` y luego a `en`; cambio de idioma en caliente re-evalúa traducciones sin recarga).
- **Dependencies:** `T-001`
- **Acceptance criteria (textual de `spec.md` — `AC-010`):**
  > "Cobertura operativa de los 19 catálogos migrados, cadena de respaldo `regional → base → en` verificada por prueba automatizada y cambio de idioma en caliente sin reiniciar el proceso."
- **Files affected:**
  - `clio/src/i18n/locales/*.json` (`[contrato: §2.2]` — copia ampliada desde `[repo: neo/locales/]`)
  - `clio/src/i18n/index.ts` (`[contrato: §2.2]`)
  - `clio/src/__tests__/i18n.test.ts` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-006 — Transferencia de tipografías OFL, tokens anti-slop (`Light` / `Paper` / `Night`) y disciplina `tabular-nums`
- **Requirement anchors:** `REQ-009`
- **Slice type:** `vertical` — *Justificación:* Aplica las pasadas 1 a 5 de `UI-Skills.md` (`Spacing 4px`, `Color`, `Icons`, `Copy`, `Typography`) entregando conmutación instantánea de los tres temas sin recarga, cero emojis y contadores tabulares fijos.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/tokens-and-themes.test.tsx` (3 aserciones: conmutar `light/paper/night` muta `document.documentElement.dataset.theme` en el acto sin recargar; 0 caracteres emoji en componentes base; contadores aplican `tabular-nums` sin clases de animación tipo odómetro).
- **Dependencies:** `T-001`
- **Acceptance criteria (textual de `spec.md` — `AC-009`):**
  > "Cambio instantáneo entre *Light*, *Paper* y *Night* sin recarga de página, cero uso de emojis como iconografía de interfaz y contadores numéricos renderizados con dígitos tabulares de ancho constante sin animaciones tipo odómetro."
- **Files affected:**
  - `clio/src/assets/fonts/` (`[contrato: §2.2]` — transferido junto con `LICENSE-*.txt` desde `[repo: neo/fonts/]`)
  - `clio/src/styles/tokens.css` (`[contrato: §2.2]`)
  - `clio/src/__tests__/tokens-and-themes.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-007 — `appStore` (`zustand`) con mutación optimista y aviso discreto no bloqueante (`sonner`) ante fallo de guardado
- **Requirement anchors:** `REQ-013`
- **Slice type:** `vertical` — *Justificación:* Conecta `appStore` con `clioBridge.updateSettings` garantizando que ante un `AppError` de disco la preferencia se mantiene en sesión y aparece un único toast descartable en `sonner`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/settings-error-toast.test.tsx` (3 aserciones: al fallar `updateSettings` el nuevo `theme` se conserva en `appStore`; no lanza excepción no manejada; renderiza un único toast no bloqueante con texto traducido).
- **Dependencies:** `T-004`, `T-005`, `T-006`
- **Acceptance criteria (textual de `spec.md` — `AC-013`):**
  > "Ante fallo simulado de escritura, el estado en memoria se conserva, no se produce cierre inesperado y se presenta un único aviso flotante descartable."
- **Files affected:**
  - `clio/src/store/appStore.ts` (`[contrato: §2.2]`)
  - `clio/src/__tests__/settings-error-toast.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (consume `clioBridge.ts` existente) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-008 — Barra superior unificada de `44 px` (`TitleBar`), borde `1 px`, región de arrastre y doble clic maximizar
- **Requirement anchors:** `REQ-003`
- **Slice type:** `vertical` — *Justificación:* Construye la estructura común de `TitleBar.tsx` respetando los `44 px` exactos, la separación `1 px` y la delegación de arrastre/maximizado a `clioBridge` solo en áreas libres de botones (`R-01`).
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/titlebar-geometry.test.tsx` (3 aserciones: cabecera tiene `44 px` / `h-11` y borde inferior `1 px`; mousedown en área libre invoca `clioBridge.startDragging()`; doble clic en área libre invoca `clioBridge.toggleMaximize()` mientras clic en botón no dispara arrastre).
- **Dependencies:** `T-007`
- **Acceptance criteria (textual de `spec.md` — `AC-003`):**
  > "Altura medida de barra superior exactamente igual a `44 px`, separación inferior de `1 px` y arrastre/maximizado nativo funcional."
- **Files affected:**
  - `clio/src/components/shell/TitleBar.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/titlebar-geometry.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` (usa permisos `core:window` a través de `clioBridge.ts`) · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-009 — Controles de ventana derechos en Windows y Linux sin semáforo izquierdo
- **Requirement anchors:** `REQ-004`
- **Slice type:** `vertical` — *Justificación:* Verifica y entrega el comportamiento específico *Windows-First* y Linux de `WindowControls` dentro de `TitleBar.tsx`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/titlebar-win-linux.test.tsx` (3 aserciones: en `windows` y `linux` existen los 3 botones derechos minimizar/maximizar/cerrar; sus clics invocan las 3 acciones en `clioBridge`; no existe grupo de semáforo izquierdo en el DOM).
- **Dependencies:** `T-008`
- **Acceptance criteria (textual de `spec.md` — `AC-004`):**
  > "Verificación visual y funcional de los tres controles en el extremo derecho y ausencia total de botones circulares tipo semáforo en el extremo izquierdo en Windows y Linux."
- **Files affected:**
  - `clio/src/components/shell/TitleBar.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/titlebar-win-linux.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-010 — Controles de ventana tipo semáforo izquierdo exclusivos para macOS
- **Requirement anchors:** `REQ-005`
- **Slice type:** `vertical` — *Justificación:* Entrega la variante condicional para `platform === "macos"` asegurando cero duplicación de botones de ventana a la derecha.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/titlebar-macos.test.tsx` (2 aserciones: en `macos` se renderiza el grupo semáforo izquierdo funcional; el grupo de controles derechos de ventana no existe en el DOM).
- **Dependencies:** `T-009`
- **Acceptance criteria (textual de `spec.md` — `AC-005`):**
  > "En plataforma `macos`, renderizado izquierdo activo y cero controles de cierre/minimizado en la esquina derecha."
- **Files affected:**
  - `clio/src/components/shell/TitleBar.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/titlebar-macos.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-011 — Paneles interactivos (`LibrarySidebar`, `SheetListPane`, `EditorStage`, `InspectorDrawer`) y atajos internacionales `Ctrl/Cmd+1/2/4`
- **Requirement anchors:** `REQ-006`
- **Slice type:** `vertical` — *Justificación:* Ensambla las columnas del cascarón horizontal en `AppShell.tsx` (pasadas 6–8 de `UI-Skills.md`) junto con `shortcuts.ts` (`keyLetter` internacional) para alternar individualmente cada panel.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/panel-toggles.test.tsx` (3 aserciones: clic y `Ctrl+1/2/4` alternan individualmente Biblioteca, Lista de Hojas e Inspector sin alterar los demás; actualización sincrónica inmediata `< 16 ms`; funciona con eventos simulados de distribución no estadounidense).
- **Dependencies:** `T-009`
- **Acceptance criteria (textual de `spec.md` — `AC-006`):**
  > "Respuesta inmediata (`< 16 ms` al inicio de transición) ante clic y atajo para cada uno de los paneles (`Biblioteca`, `Lista de Hojas`, `Inspector`), funcionando también en distribuciones de teclado no estadounidenses."
- **Files affected:**
  - `clio/src/lib/shortcuts.ts` (`[contrato: §2.2]`)
  - `clio/src/components/shell/LibrarySidebar.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/SheetListPane.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/EditorStage.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/InspectorDrawer.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/AppShell.tsx` (`[contrato: §2.2]`)
  - `clio/src/main.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/panel-toggles.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-012 — Modo Concentración (`Ctrl/Cmd+3`) con memoria y restauración exacta de paneles previos
- **Requirement anchors:** `REQ-007`
- **Slice type:** `vertical` — *Justificación:* Implementa la máquina de estados de Modo Concentración en `appStore` + `AppShell` (incluyendo atenuación suave de barra superior de la pasada 9 `Motion` de `UI-Skills.md`).
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/concentration-mode.test.tsx` (2 aserciones: `Ctrl+3` con `{ library: true, sheetList: false, inspector: true }` oculta los tres paneles periféricos; un segundo `Ctrl+3` restaura exactamente `{ library: true, sheetList: false, inspector: true }`).
- **Dependencies:** `T-011`
- **Acceptance criteria (textual de `spec.md` — `AC-007`):**
  > "Colapso completo de paneles periféricos al entrar en Modo Concentración y restauración exacta del estado previo de paneles al salir."
- **Files affected:**
  - `clio/src/store/appStore.ts` (`[contrato: §2.2]`)
  - `clio/src/components/shell/AppShell.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/TitleBar.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/concentration-mode.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-013 — Paleta rápida de comandos (`Ctrl/Cmd+K` sobre `cmdk`) para paneles, concentración, temas e idiomas
- **Requirement anchors:** `REQ-008`
- **Slice type:** `vertical` — *Justificación:* Integra `CommandPalette.tsx` (`cmdk` + Radix Dialog) conectando filtrado instantáneo por teclado y ejecución directa sobre `appStore` e `i18n`.
- **Independently verifiable:** `sí` — *Mecanismo:* `npm --prefix clio test -- src/__tests__/command-palette.test.tsx` (3 aserciones: abre con `Ctrl+K` y cierra con `Escape` devolviendo foco; filtra acciones al escribir; navegar con flechas y pulsar `Enter` ejecuta cambio de tema, idioma y panel).
- **Dependencies:** `T-012`
- **Acceptance criteria (textual de `spec.md` — `AC-008`):**
  > "Apertura con `Ctrl/Cmd+K`, filtrado instantáneo por texto, navegación completa con flechas/`Enter`/`Escape` y ejecución verificada de acciones de tema, idioma y paneles."
- **Files affected:**
  - `clio/src/components/command/CommandPalette.tsx` (`[contrato: §2.2]`)
  - `clio/src/components/shell/AppShell.tsx` (`[contrato: §2.2]`)
  - `clio/src/__tests__/command-palette.test.tsx` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## T-014 — Validación E2E multi-resolución horizontal (`1024 px`, `1440 px`, `1920 px`) sin desbordamientos
- **Requirement anchors:** `REQ-002`
- **Slice type:** `vertical` — *Justificación:* Cierra la parte visual real en navegador de `AC-002` comprobando ausencia de desbordamiento horizontal (`scrollWidth <= clientWidth`) y preservación del layout de escritorio en las tres anchuras objetivo.
- **Independently verifiable:** `sí` — *Mecanismo:* `npx --prefix clio playwright test e2e/stage0-shell.spec.ts` (3 aserciones: cero overflow horizontal en `1024×640`, `1440×900` y `1920×1080` con paneles e Inspector abiertos).
- **Dependencies:** `T-013`
- **Acceptance criteria (textual de `spec.md` — `AC-002`):**
  > "Imposibilidad de redimensionar la ventana por debajo de `1024 × 640 px` y ausencia de rupturas o desbordamientos horizontales en `1024 px`, `1440 px` y `1920 px`."
- **Files affected:**
  - `clio/playwright.config.ts` (`[contrato: §2.2]`)
  - `clio/e2e/stage0-shell.spec.ts` (`[contrato: §2.2]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `no` · ¿Requiere `spawn_blocking`? `no` · ¿Actualiza capability? `no`.

---

## Checklist de Salida de Fase 5 (Gate previo a Fase 6)

- [x] Cada `REQ-*` de `spec.md` (`REQ-001` a `REQ-013`) está cubierto por al menos una tarea con su ancla explícita.
- [x] Ninguna tarea carece de `Requirement anchors`.
- [x] Cada tarea (`T-001` a `T-014`) contiene 1 único `AC-*` citado textualmente sin paráfrasis, 1 único mecanismo de verificación y `<= 3` aserciones independientes.
- [x] Ninguna tarea modifica más de un contrato público IPC (`T-003` modifica solo `settings_update`; `T-004` modifica solo `app_bootstrap`).
- [x] Las dependencias forman un grafo dirigido acíclico (`T-001 → {T-002 → T-003 → T-004, T-005, T-006} → T-007 → T-008 → T-009 → {T-010, T-011 → T-012 → T-013 → T-014}`).
- [x] El 100% de rutas en `Files affected` existe en `[repo]` o está declarado en `docs/specs/etapa-0/plan.md §2`.
