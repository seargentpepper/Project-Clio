# Plan Técnico — Etapa 0: Cascarón Interactivo de Escritorio, Preferencias Base e Idiomas

> **Cumplimiento SDD (Fase 4):** Toda ruta, tipo, comando o afirmación técnica porta su ancla obligatoria (`[repo: ...]`, `[spec: REQ-XXX]` o `[contrato: §X]`). Este documento no contiene código de implementación.

---

## 0. Restricciones Globales

Todos los artefactos y tareas de la Etapa 0 respetan de forma literal las siguientes cotas:

- **Directorio raíz de aplicación nueva:** `clio/` (`clio/src-tauri/` para backend y `clio/src/` para frontend), manteniendo `neo/` sin modificaciones de código hasta el cierre de Fase 8 (`[repo: docs/constitution.md:29]`, `[repo: AGENTS.md:40-44]`).
- **Plataforma prioritaria y compatibilidad:** *Windows-First* sobre WebView2, manteniendo compatibilidad estructural para Linux y macOS (`[repo: AGENTS.md:65]`, `[spec: REQ-004]`, `[spec: REQ-005]`).
- **Geometría mínima y alcance de vista:** `minWidth = 1024 px`, `minHeight = 640 px`, `decorations = false`; prohibido implementar puntos de ruptura para móvil o tableta vertical (`[spec: REQ-002]`, `[repo: docs/debt-register.md:19]`).
- **Presupuesto de arranque en frío:** Tiempo desde el inicio del proceso hasta el primer estado interactivo hidratado `< 500 ms`, con cero llamadas IPC síncronas bloqueantes (`[spec: REQ-001]`, `[repo: docs/constitution.md:30]`).
- **Cero pánicos y tipado estricto:** Todo comando IPC retorna `Result<T, AppError>` con tipos TypeScript autogenerados mediante `tauri-specta` + `specta` en la misma tarea (`[repo: stacks/tauri.md:10-16]`).
- **Concurrencia sin bloqueos:** Toda lectura o escritura de disco en comandos asíncronos se ejecuta dentro de `spawn_blocking` (`[repo: stacks/tauri.md:22]`).
- **Sistema de diseño anti-slop (`UI-Skills.md`):**
  - Escala espacial estricta de `4 px` (`4, 8, 12, 16, 24, 32, 48, 64 px`) y barra superior fija de `44 px` (`[repo: UI-Skills.md:89]`, `[spec: REQ-003]`).
  - Radios: `6 px` en controles/filas, `8 px` en modales/paleta, `0 px` en divisores de `1 px` (`[repo: UI-Skills.md:82]`).
  - Neutros tintados (matiz frío `220°` en barra `#F4F5F7` y paneles `#F6F6F7`; matiz papel `42°` en lienzo `#FAF9F6`; carbón tintado `220°` `#191A1C` / `#202225` en *Night*; prohibido `#000000` puro) y acento único `#0A84FF` (`[repo: UI-Skills.md:90]`, `[repo: stitch_ui_clone_app/stitch_ui_clone_app/ulysses_desktop_vista_horizontal_3_paneles/code.html:76-165]`, `[repo: stitch_ui_clone_app/stitch_ui_clone_app/ulysses_desktop_modo_concentraci_n_distraction_free/code.html:14-18]`).
  - Cero emojis como iconografía; contadores con `tabular-nums` sin animaciones de odómetro (`[repo: UI-Skills.md:91]`, `[spec: REQ-009]`).
  - Orden obligatorio de construcción visual en 9 pasadas: `Spacing → Color → Icons → Copy → Typography → Layout → Details → Visuals → Motion` (`[repo: UI-Skills.md:86-97]`).

---

## 1. Contexto y Anclaje (*Technical Discovery*)

El descubrimiento de solo lectura sobre el repositorio actual fija los cimientos reutilizables y los reemplazos:

1. **Eliminación del arranque síncrono de NEO:** En NEO, `preload.js` bloquea el arranque con `ipcRenderer.sendSync('i18n:get')` (`[repo: neo/preload.js:77]`, `[repo: neo/main.js:138-141]`) consumido al evaluar `app/core.js` (`[repo: neo/app/core.js:8-11]`). En Clio se sustituye por el contrato asíncrono único `app_bootstrap` (`[contrato: §3.1]`, `[spec: REQ-001]`).
2. **Reutilización de los 19 catálogos de idioma y resolución regional:** `neo/locales/` contiene 19 archivos JSON (`de`, `de-CH`, `el`, `en`, `es`, `fr`, `fr-CA`, `hu`, `it`, `ko`, `nl`, `pl`, `pt`, `pt-PT`, `ro`, `ru`, `tr`, `uk`, `vi`) con `_meta.name`, reglas plurales `Intl.PluralRules` y fusión `base → regional → en → clave` (`[repo: neo/i18n.js:25-73]`, `[repo: neo/main.js:79-128]`). Se migran a `clio/src/i18n/` ampliando las claves propias del cascarón de 3 paneles (`[contrato: §2.2]`, `[spec: REQ-010]`).
3. **Reutilización de tipografías abiertas OFL:** `neo/fonts/` ya incluye familias abiertas con sus archivos `LICENSE-*.txt` (`iA Writer Quattro S`, `Source Serif Pro`, `IBM Plex Mono`, `Libre Baskerville`, `Gelasio`, `Alegreya`, `TeX Gyre Pagella`, `Jost`) (`[repo: neo/app/startup.js:26-34]`). Se transfieren las familias editoriales/monoespaciadas núcleo a `clio/src/assets/fonts/` junto con `@fontsource-variable/inter` para el *chrome* de interfaz (`[contrato: §2.2]`, `[spec: REQ-009]`).
4. **Persistencia durable y respaldo `.bak`:** NEO protege `settings.json` mediante escritura temporal + `fsync` + copia `.bak` y recuperación silenciosa si el JSON está corrupto (`[repo: neo/main.js:58-61]`, `[repo: neo/main.js:729-744]`, `[repo: neo/main.js:869-884]`). Clio replica esta garantía en Rust sobre `app_config_dir` usando `tempfile` (`[contrato: §2.1]`, `[spec: REQ-011]`, `[spec: REQ-012]`).
5. **Atajos compatibles con teclados internacionales:** La resolución `keyLetter` de NEO prioriza el carácter producido y cae al código físico cuando el alfabeto no es latino (`[repo: neo/scripts/key-letter.test.js:13-22]`). Se porta como utilidad tipada en `clio/src/lib/shortcuts.ts` para `Ctrl/Cmd+1/2/3/4` y `Ctrl/Cmd+K` (`[contrato: §2.2]`, `[spec: REQ-006]`, `[spec: REQ-008]`).
6. **Anclaje visual en prototipos Stitch:** La estructura espacial del cascarón toma la barra de `44 px`, migas de pan centrales, iconos de trazo uniforme y columnas de los prototipos de escritorio (`[repo: stitch_ui_clone_app/stitch_ui_clone_app/ulysses_desktop_vista_horizontal_3_paneles/code.html:76-180]`, `[repo: stitch_ui_clone_app/stitch_ui_clone_app/ulysses_desktop_inspector_nativo_macos_goal_outline_detallados/code.html:76-145]`), corrigiendo controles de ventana según SO (`[spec: REQ-004]`, `[spec: REQ-005]`).

---

## 2. Arquitectura y Componentes

> **Justificación general del *discovery*:** Dado que `clio/` aún no existe en el repositorio (`[repo: AGENTS.md:3]`), todos los módulos bajo `clio/` son nuevos por definición, anclados en los contratos de este plan y alimentados por los activos transferidos desde `neo/`.

### 2.1 Componentes Backend en Rust (`clio/src-tauri/`) — `[contrato: §2.1]`

| Módulo / Ruta nueva | Responsabilidad | Ancla / Origen |
| :--- | :--- | :--- |
| `clio/src-tauri/Cargo.toml`, `clio/src-tauri/build.rs`, `clio/src-tauri/src/main.rs` | Manifiesto de crates (`tauri`, `tauri-specta`, `specta`, `tokio`, `serde`, `serde_json`, `tauri-plugin-window-state`, `tempfile`, `thiserror`) y binario de entrada. | `[contrato: §2.1]`, `[repo: Clio.md:112]` |
| `clio/src-tauri/tauri.conf.json` | Configuración de ventana principal (`decorations: false`, `width: 1440`, `height: 900`, `minWidth: 1024`, `minHeight: 640`, CSP estricta). | `[spec: REQ-002]`, `[spec: REQ-003]` |
| `clio/src-tauri/capabilities/default.json` | Permisos mínimos de Etapa 0: control de ventana sin bordes (minimizar, maximizar/restaurar, cerrar, arrastrar) y `window-state`. | `[spec: REQ-003]`, `[spec: REQ-004]`, `[spec: REQ-011]`, `[repo: stacks/tauri.md:31-35]` |
| `clio/src-tauri/src/error.rs` | Definición única de `AppError` (`Serialize + specta::Type`) con código, categoría, `user_key` y `recoverable`. | `[repo: docs/error-taxonomy.md:10-37]`, `[spec: REQ-013]` |
| `clio/src-tauri/src/models/settings.rs` | Tipos de dominio serializables (`UserSettings`, `SettingsPatch`, `ThemeMode`, `PanelLayoutState`, `PlatformKind`, `BootstrapPayload`). | `[contrato: §3.2]`, `[spec: REQ-001]`, `[spec: REQ-011]` |
| `clio/src-tauri/src/services/settings_store.rs` | Lectura tolerante a fallos (primario → `.bak` → defaults seguros + log interno) y escritura atómica con `NamedTempFile` + `sync_all` en `app_config_dir`. | `[repo: neo/main.js:729-744,869-884]`, `[spec: REQ-011]`, `[spec: REQ-012]`, `[spec: REQ-013]` |
| `clio/src-tauri/src/services/locale_detector.rs` | Detección de idioma del sistema anfitrión y normalización BCP-47 hacia los 19 idiomas disponibles o `en`. | `[repo: neo/main.js:99-135]`, `[spec: REQ-010]`, `[spec: REQ-012]` |
| `clio/src-tauri/src/commands/app.rs` | Comandos IPC asíncronos `app_bootstrap` y `settings_update` delegando I/O a `spawn_blocking`. | `[contrato: §3.1]`, `[repo: stacks/tauri.md:22]` |
| `clio/src-tauri/src/lib.rs` | Registro de `tauri-plugin-window-state`, estado `SettingsService`, recolector `tauri-specta` y exportación de bindings TS en modo test/debug. | `[repo: stacks/tauri.md:14-16]`, `[spec: REQ-011]` |

### 2.2 Componentes Frontend en TypeScript + React 19 (`clio/src/`) — `[contrato: §2.2]`

| Módulo / Ruta nueva | Responsabilidad | Ancla / Origen |
| :--- | :--- | :--- |
| `clio/package.json`, `clio/vite.config.ts`, `clio/tsconfig.json`, `clio/index.html`, `clio/src/main.tsx` | Manifiesto npm, bundler Vite + Tailwind v4 + Vitest, configuración TS estricta y punto de montaje asíncrono de React 19. | `[contrato: §2.2]`, `[repo: Clio.md:113]`, `[spec: REQ-001]` |
| `clio/playwright.config.ts`, `clio/e2e/stage0-shell.spec.ts`, `clio/src/__tests__/` | Configuración y suites de pruebas unitarias/componentes (`Vitest`) y E2E (`Playwright`) en viewports `>= 1024 px`. | `[contrato: §5]`, `[spec: REQ-002]` |
| `clio/src/ipc/bindings.ts` | Archivo autogenerado por `tauri-specta` (prohibida su edición manual). | `[repo: stacks/tauri.md:14-16]` |
| `clio/src/bridge/clioBridge.ts` | Único cliente autorizado para invocar `app_bootstrap`, `settings_update` y acciones nativas de ventana (`minimize`, `toggleMaximize`, `close`, `startDragging`). | `[repo: stacks/tauri.md:49]`, `[spec: REQ-003]`, `[spec: REQ-004]` |
| `clio/src/assets/fonts/` | Fuentes OFL transferidas de `neo/fonts/` (`iA Writer Quattro S`, `Source Serif Pro`, `IBM Plex Mono` + `LICENSE-*.txt`) más `@fontsource-variable/inter`. | `[repo: neo/app/startup.js:26-34]`, `[repo: docs/neo-retirement.md:52]`, `[spec: REQ-009]` |
| `clio/src/i18n/locales/*.json` y `clio/src/i18n/index.ts` | Los 19 catálogos migrados de `neo/locales/` ampliados con etiquetas del cascarón Ulysses + motor tipado `t()`, plurales y cadena de respaldo `regional → base → en → key`. | `[repo: neo/i18n.js:31-73]`, `[repo: docs/neo-retirement.md:53]`, `[spec: REQ-010]` |
| `clio/src/styles/tokens.css` | Tokens de escala `4 px`, temas `[data-theme="light" \| "paper" \| "night"]`, bordes `1 px`, acento `#0A84FF`, scrollbars `6 px` y utilidad `tabular-nums`. | `[repo: neo/styles.css:4-25]`, `[repo: UI-Skills.md:89-97]`, `[spec: REQ-009]` |
| `clio/src/store/appStore.ts` | Estado reactivo en `zustand`: `theme`, `locale`, `platform`, `panels` (`libraryOpen`, `sheetListOpen`, `inspectorOpen`), `concentrationMode` y `previousPanels` para restaurar al salir de concentración. | `[repo: docs/contracts/state.md:21-22]`, `[spec: REQ-006]`, `[spec: REQ-007]` |
| `clio/src/lib/shortcuts.ts` | Gestor global de teclado internacional (`keyLetter` portado de NEO) para `Ctrl/Cmd+1/2/3/4` y `Ctrl/Cmd+K`. | `[repo: neo/scripts/key-letter.test.js:13-22]`, `[spec: REQ-006]`, `[spec: REQ-007]`, `[spec: REQ-008]` |
| `clio/src/components/shell/TitleBar.tsx` | Barra unificada de `44 px` con región de arrastre, conmutadores de paneles, miga de pan contextual, herramientas derechas y `WindowControls` adaptados por `platform` (`right` en Win/Linux, `left` semáforo solo en `macos`). | `[spec: REQ-003]`, `[spec: REQ-004]`, `[spec: REQ-005]` |
| `clio/src/components/shell/LibrarySidebar.tsx` | Columna 1 (`~240 px`): estado inicial editorial con secciones *Biblioteca*, *Filtros Inteligentes*, *Darlings* y contadores `tabular-nums`. | `[spec: REQ-006]`, `[spec: REQ-009]` |
| `clio/src/components/shell/SheetListPane.tsx` | Columna 2 (`~272 px`): cabecera de grupo y estado inicial de lista de hojas con indicador de meta estático sin animaciones de giro. | `[spec: REQ-006]`, `[spec: REQ-009]` |
| `clio/src/components/shell/EditorStage.tsx` | Columna 3 (flexible): lienzo calmado de papel (`#FAF9F6` / tema activo) mostrando bienvenida editorial y estado listo para Etapa 2, centrado en Modo Concentración. | `[spec: REQ-007]`, `[spec: REQ-009]` |
| `clio/src/components/shell/InspectorDrawer.tsx` | Columna 4 (`~280 px`, colapsable): esqueleto limpio del Inspector con anillo SVG de progreso (`#0A84FF`) y contadores `tabular-nums`. | `[spec: REQ-006]`, `[spec: REQ-009]` |
| `clio/src/components/command/CommandPalette.tsx` | Diálogo modal sobre `cmdk` + Radix Dialog (`Ctrl/Cmd+K`) con acciones filtrables para paneles, concentración, temas y los 19 idiomas. | `[spec: REQ-008]`, `[spec: REQ-010]` |
| `clio/src/components/shell/AppShell.tsx` | Orquestador de layout horizontal (`>= 1024 px`), proveedor de `Toaster` (`sonner`) para avisos no bloqueantes y manejo del desvanecimiento sutil de barra en concentración. | `[spec: REQ-001]`, `[spec: REQ-002]`, `[spec: REQ-013]` |

---

## 3. Interfaces y Contratos

### 3.1 Comandos IPC Nuevos (`[contrato: §3.1]` → actualizan `docs/contracts/ipc.md`)

| Comando | Versión | Entrada | Salida (`Ok`) | Errores posibles (`AppError`) | Capability |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `app_bootstrap` | `v1` | *(sin argumentos)* | `BootstrapPayload` | `Internal` *(nunca falla por config corrupta: aplica recuperación silenciosa según `REQ-012`)* | `default` |
| `settings_update` | `v1` | `patch: SettingsPatch` | `UserSettings` | `PermissionDenied`, `AtomicWriteFailed`, `InvalidPath`, `Internal` | `default` |

*(En Etapa 0 no se emiten eventos asíncronos desde Rust hacia Frontend; el primer evento `fs://workspace-delta` entra en Etapa 1).*

### 3.2 Contratos de Tipos Serializables (`[contrato: §3.2]`)

- **`PlatformKind`:** Enumeración cerrada `windows | linux | macos`.
- **`ThemeMode`:** Enumeración cerrada `light | paper | night` (por defecto: `light`).
- **`PanelLayoutState`:**
  - `library_open: bool` (por defecto: `true`)
  - `sheet_list_open: bool` (por defecto: `true`)
  - `inspector_open: bool` (por defecto: `false`)
  - `concentration_mode: bool` (por defecto: `false`)
  - `previous_panels: Option<{ library_open: bool, sheet_list_open: bool, inspector_open: bool }>` (para restaurar con exactitud al salir de concentración — `[spec: REQ-007]`).
- **`UserSettings`:**
  - `schema_version: u8` (`1`)
  - `theme: ThemeMode`
  - `ui_language: String` (código BCP-47 validado contra los 19 catálogos soportados; por defecto detectado del SO o `en`)
  - `layout: PanelLayoutState`
- **`SettingsPatch`:** Campos opcionales (`theme?`, `ui_language?`, `layout?`) para actualización parcial atómica.
- **`LanguageOption`:** `{ code: String, native_name: String }`.
- **`BootstrapPayload`:**
  - `platform: PlatformKind`
  - `app_version: String`
  - `settings: UserSettings`
  - `available_languages: Vec<LanguageOption>`
  - `recovered_from_corrupt_config: bool` (bandera diagnóstica interna; no dispara modal al usuario — `[spec: REQ-012]`).

### 3.3 Taxonomía de Errores Activada en Etapa 0 (`[contrato: §3.3]`)

Se pasan de `PLANIFICADO` a `ACTIVO` en `docs/error-taxonomy.md` cuatro variantes:
- `InvalidPath` (`SECURITY_INVALID_PATH`, `recoverable: true`) — si `ui_language` contiene caracteres fuera de patrón BCP-47 seguro (`[repo: neo/main.js:74]`).
- `PermissionDenied` (`IO_PERMISSION_DENIED`, `recoverable: true`) — sin permisos en directorio de configuración (`[spec: REQ-013]`).
- `AtomicWriteFailed` (`IO_ATOMIC_WRITE_FAILED`, `recoverable: true`) — fallo en temporal/`sync_all`/renombrado (`[spec: REQ-013]`).
- `Internal` (`INTERNAL_UNEXPECTED`, `recoverable: true`) — fallo inesperado en hilo `spawn_blocking`.

### 3.4 Superficie de Permisos / Capabilities (`clio/src-tauri/capabilities/default.json` — `[contrato: §3.4]`)

- Ventana destinataria: `["main"]`.
- Permisos incluidos:
  - `core:default`
  - `core:window:allow-minimize`
  - `core:window:allow-toggle-maximize`
  - `core:window:allow-close`
  - `core:window:allow-start-dragging`
  - `window-state:default` (persistencia automática de tamaño/posición de ventana — `[spec: REQ-011]`).
  - Permisos autogenerados/propios para `app_bootstrap` y `settings_update`.
- **Cero acceso en Etapa 0** a `fs` arbitrario del usuario ni a `shell` / sidecars.

---

## 4. Modelo de Datos y Flujo de Estado

1. **Almacenamiento físico de preferencias (`[spec: REQ-011]`, `[spec: REQ-012]`):**
   - Ubicación exclusiva: `<app_config_dir>/com.projectclio.app/settings.json` + respaldo `<app_config_dir>/com.projectclio.app/settings.json.bak` (jamás dentro de carpetas de documentos del usuario — `[repo: docs/constitution.md:24]`).
   - Geometría de ventana (`width`, `height`, `x`, `y`, `maximized`): persistida por `tauri-plugin-window-state` en `<app_config_dir>/com.projectclio.app/.window-state.json`, respetando siempre `minWidth: 1024` y `minHeight: 640` (`[spec: REQ-002]`).
2. **Flujo de arranque y recuperación (`[spec: REQ-001]`, `[spec: REQ-012]`):**
   - Al ejecutar `app_bootstrap`, Rust intenta leer `settings.json` dentro de `spawn_blocking`.
   - Si no existe: construye `UserSettings::default()` resolviendo el idioma del SO contra la lista de 19 códigos.
   - Si `settings.json` está corrupto: intenta restaurar desde `settings.json.bak`; si tampoco es válido, registra el aviso en el log interno, retorna `UserSettings::default()` con `recovered_from_corrupt_config = true` y nunca bloquea ni lanza error al frontend.
   - El frontend aplica `data-theme` en `document.documentElement` e inicializa `i18n` antes del primer pintado de `<AppShell />`, evitando destellos de tema o claves sin traducir.
3. **Flujo de mutación optimista y aviso de fallo (`[spec: REQ-006]`, `[spec: REQ-007]`, `[spec: REQ-009]`, `[spec: REQ-013]`):**
   - Cuando el usuario cambia tema, idioma o visibilidad de paneles (desde `TitleBar`, atajo o `CommandPalette`), `appStore` aplica el cambio de inmediato en memoria (`< 16 ms`).
   - En paralelo, `clioBridge.updateSettings(patch)` invoca `settings_update`.
   - Si Rust devuelve `Err(AppError)` (`PermissionDenied` o `AtomicWriteFailed`), el estado en memoria **se mantiene intacto** para no frustrar la sesión actual y `sonner` muestra un toast discreto traducido de 4 segundos indicando que la preferencia no pudo guardarse en disco.
4. **Máquina de estados del Modo Concentración (`[spec: REQ-007]`):**
   - Entrar (`concentration_mode: false → true`): copia `{ library_open, sheet_list_open, inspector_open }` en `previous_panels` y pone los tres paneles visibles en `false`.
   - Si el usuario abre manualmente un panel lateral estando en concentración (`Ctrl+1/2/4`), `concentration_mode` pasa automáticamente a `false`.
   - Salir con `Ctrl/Cmd+3` (`concentration_mode: true → false`): restaura exactamente `previous_panels` (o `{ true, true, false }` si todos estaban cerrados previamente).

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED Previa)

Cada requisito de `spec.md` está respaldado por pruebas automatizadas que deben fallar explícitamente (**RED**) antes de escribir su implementación (**GREEN**):

| `REQ-*` | Nivel de prueba | Nombre de prueba previsto | Cómo se demostrará el fallo inicial (RED) |
| :--- | :--- | :--- | :--- |
| `REQ-001` | Integración Rust + Vitest | `bootstrap_returns_hydrated_payload_under_budget` / `app_mounts_hydrated_shell_from_async_bootstrap` | Falla porque el comando `app_bootstrap` / `AppShell` aún no retorna `BootstrapPayload` hidratado. |
| `REQ-002` | Config + E2E / Unit Layout | `tauri_config_enforces_min_1024x640_and_frameless` / `shell_renders_three_horizontal_columns_at_1024px` | Falla al validar `tauri.conf.json` y al comprobar que el contenedor mantiene layout horizontal sin colapso móvil en `1024 px`. |
| `REQ-003` | Unit / Component (`Vitest`) | `titlebar_is_44px_with_drag_region_on_free_space` | Falla porque `TitleBar` no existe o carece de altura `h-11` (`44 px`) y atributo `data-tauri-drag-region` / doble clic maximizar. |
| `REQ-004` | Component (`Vitest`) | `titlebar_renders_right_controls_and_no_traffic_lights_on_windows_and_linux` | Falla para `platform = "windows"` y `"linux"` al verificar presencia de minimizar/maximizar/cerrar a la derecha y ausencia de semáforo izquierdo. |
| `REQ-005` | Component (`Vitest`) | `titlebar_renders_left_traffic_lights_exclusively_on_macos` | Falla para `platform = "macos"` al verificar semáforo izquierdo y ausencia de botones derechos de ventana. |
| `REQ-006` | Unit Store + Component (`Vitest`) | `panel_shortcuts_toggle_library_sheetlist_and_inspector_independently_across_keyboards` | Falla al simular `Ctrl+1`, `Ctrl+2`, `Ctrl+4` y distribuciones AZERTY/Dvorak sobre `shortcuts` + `AppShell`. |
| `REQ-007` | Unit Store + Component (`Vitest`) | `concentration_mode_collapses_all_peripherals_and_restores_exact_previous_panels` | Falla al alternar `Ctrl+3` desde un estado `{ library: true, sheetList: false, inspector: true }` y verificar restauración exacta. |
| `REQ-008` | Component (`Vitest`) | `command_palette_opens_on_mod_k_filters_and_executes_theme_language_and_panel_actions` | Falla al disparar `Ctrl+K`, filtrar por texto, pulsar `Enter` y cerrar con `Escape`. |
| `REQ-009` | Component + Style Audit (`Vitest`) | `theme_switching_updates_root_dataset_without_reload_and_enforces_no_emojis_and_tabular_nums` | Falla al conmutar `light → paper → night`, auditar ausencia de caracteres emoji en el árbol renderizado y exigir clase `tabular-nums` en contadores. |
| `REQ-010` | Unit (`Vitest` + Rust) | `i18n_loads_all_19_locales_with_regional_to_base_to_english_fallback` | Falla al probar resolución `fr-CA → fr → en → key`, plurales e integridad de los 19 archivos JSON en `clio/src/i18n/locales/`. |
| `REQ-011` | Unit Rust (`cargo test`) | `settings_store_persists_and_reloads_theme_locale_and_layout_atomically` | Falla sobre `TempDir` antes de implementar `SettingsStore::save_patch` + recarga. |
| `REQ-012` | Unit Rust (`cargo test`) | `settings_store_recovers_silently_from_missing_or_corrupt_json_and_uses_bak_when_valid` | Falla al escribir bytes truncados `"{corrupt"` en `settings.json` y exigir `Ok(BootstrapPayload)` con defaults o `.bak`. |
| `REQ-013` | Unit Rust + Component (`Vitest`) | `failed_settings_write_returns_recoverable_app_error_keeps_session_state_and_shows_sonner_toast` | Falla al simular `AtomicWriteFailed` / `PermissionDenied` en `clioBridge.updateSettings`, exigiendo que el tema en sesión no revierta y aparezca el toast de `sonner`. |
| E2E Etapa 0 | E2E (`Playwright`) | `e2e_stage0_workbench_shell_themes_shortcuts_and_command_palette` | Valida de extremo a extremo el cascarón en viewport `>= 1024 px`, atajos `Ctrl+1/2/3/4/K`, temas e idiomas. |

---

## 6. Secuenciación, Dependencias y Retiro de `neo/`

### 6.1 Grafo Acíclico de Construcción (Vista previa hacia Fase 5)

1. **`T-001`** — Inicializar esqueleto `clio/` (`clio/src-tauri/` + `clio/src/`), `tauri.conf.json` (`1024×640`, `decorations: false`) y `capabilities/default.json` (`REQ-002`).
2. **`T-002`** — Implementar `AppError`, modelos `UserSettings`/`BootstrapPayload` y `locale_detector` en Rust (`REQ-010`, `REQ-012`, `REQ-013`). *(Depende de `T-001`)*.
3. **`T-003`** — Implementar `SettingsStore` atómico con `.bak` y recuperación silenciosa ante corrupción (`REQ-011`, `REQ-012`, `REQ-013`). *(Depende de `T-002`)*.
4. **`T-004`** — Exponer comandos `app_bootstrap` y `settings_update` con `spawn_blocking`, generar `bindings.ts` vía `tauri-specta`, crear `clioBridge.ts` y actualizar `docs/contracts/ipc.md` + `docs/error-taxonomy.md` (`REQ-001`, `REQ-011`). *(Depende de `T-003`)*.
5. **`T-005`** — Transferir las tipografías OFL núcleo de `neo/fonts/` + `@fontsource-variable/inter` y definir `tokens.css` siguiendo las pasadas 1–5 de `UI-Skills.md` (`Spacing`, `Color`, `Icons`, `Copy`, `Typography`) para `Light`, `Paper` y `Night` (`REQ-009`). *(Depende de `T-001`)*.
6. **`T-006`** — Transferir los 19 catálogos de `neo/locales/` a `clio/src/i18n/` e implementar el motor `i18n` tipado con fallback `regional → base → en → key` (`REQ-010`). *(Depende de `T-001`)*.
7. **`T-007`** — Implementar `appStore` (`zustand`) con máquina de estados de paneles/Modo Concentración y manejo optimista + notificación de error en `sonner`, más `shortcuts.ts` internacional (`REQ-006`, `REQ-007`, `REQ-013`). *(Depende de `T-004`, `T-006`)*.
8. **`T-008`** — Implementar `TitleBar` unificada de `44 px` con arrastre y controles condicionales por SO (derecha en Windows/Linux, semáforo exclusivo en macOS) (`REQ-003`, `REQ-004`, `REQ-005`). *(Depende de `T-005`, `T-007`)*.
9. **`T-009`** — Implementar el cascarón horizontal `<AppShell />` con `LibrarySidebar`, `SheetListPane`, `EditorStage` e `InspectorDrawer` (pasadas 6–9 de `UI-Skills.md`: `Layout`, `Details`, `Visuals`, `Motion` y contadores `tabular-nums`) (`REQ-001`, `REQ-002`, `REQ-006`, `REQ-007`, `REQ-009`). *(Depende de `T-008`)*.
10. **`T-010`** — Implementar `CommandPalette` (`Ctrl/Cmd+K` sobre `cmdk` + Radix Dialog) conectada a paneles, concentración, temas y los 19 idiomas (`REQ-008`, `REQ-010`). *(Depende de `T-009`)*.
11. **`T-011`** — Ejecutar prueba E2E de flujo completo, medición de arranque en frío `< 500 ms` y scripts de auditoría transversal de Fase 7 (`REQ-001`..`REQ-013`). *(Depende de `T-010`)*.

### 6.2 Retiro Autorizado de `neo/` al Cerrar Fase 7 (Fase 8 — Lote 0)

Una vez aprobado `docs/reports/iteration-0.md`, se ejecutará exactamente el **Lote 0** de `docs/neo-retirement.md` (`[repo: docs/neo-retirement.md:39-57]`):
- Registrar el commit origen de `neo/.git` en `CHANGELOG.md` y desacoplar `neo/.git`.
- Eliminar `DESCARTABLE-0`: `neo/Claude outputs/`, `neo/.github/`, `neo/build/`, `neo/.oxlintrc.json`, `neo/.gitignore`, `neo/CONTRIBUTING.md`, `neo/TUTORIAL.md`, `neo/whats-new.json`, `neo/TRANSLATING.md` y scripts exclusivos de release/empaquetado de Electron.
- Eliminar originales ya transferidos (`EXTRAER→BORRAR` / `REFERENCIA→BORRAR`): `neo/locales/`, `neo/i18n.js`, `neo/styles.css`, `neo/preload.js`, `neo/index.html`, `neo/app/startup.js` y `neo/fonts/` (conservando copias y licencias en `clio/`).
- **Conservar intactos** según `DEBT-002`: `neo/pocket/`, `neo/art.js`, `neo/app/screenplay.js` y el resto de lotes 1–6.

---

## 7. Riesgos y Decisiones Abiertas

| ID | Riesgo / Decisión | Mitigación / Propuesta | Responsable humano | Plazo |
| :--- | :--- | :--- | :--- | :--- |
| `R-01` | En Windows (`WebView2`) con `decorations: false`, los botones dentro de `TitleBar` no reciben clics si heredan accidentalmente región de arrastre. | Aplicar región de arrastre únicamente a los contenedores neutros libres y excluir explícitamente grupos de botones, verificándolo en `T-008` y E2E. | Arquitecto / Humano | Antes de cerrar Fase 7 Etapa 0 |
| `R-02` | Empaquetar las 40+ variantes de fuentes decorativas de portadas de `neo/fonts/` inflaría el arranque inicial (`REQ-001`). | Cargar en CSS de Etapa 0 únicamente las familias de trabajo (`Inter Variable`, `iA Writer Quattro S`, `Source Serif Pro`, `IBM Plex Mono`) y archivar las tipografías exclusivas de portadas junto con los recursos estáticos sin precargarlas en arranque. | Humano (validar en este gate) | Aprobación Fase 4 |
| `D-01` | **Punto Quirúrgico #4 (Superficie de Capabilities en Etapa 0):** Inclusión de `tauri-plugin-window-state` y permisos `core:window:allow-minimize/toggle-maximize/close/start-dragging` en `capabilities/default.json`. | Requeridos estrictamente por `REQ-003`, `REQ-004` y `REQ-011`. Confirmar al aprobar este plan. | Humano | Aprobación Fase 4 |

---

## 8. Matriz de Trazabilidad Obligatoria

| Requisito (`spec.md`) | Criterio (`AC-*`) | Sección del Plan | Prueba RED nombrada | Tareas previstas |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `AC-001` | §1.1, §3.1, §4.2 | `bootstrap_returns_hydrated_payload_under_budget` / `app_mounts_hydrated_shell_from_async_bootstrap` | `T-004` |
| `REQ-002` | `AC-002` | §0, §2.1, §4.1 | `tauri_config_enforces_min_1024x640_and_frameless` / `shell_renders_three_horizontal_columns_at_1024px` | `T-001`, `T-014` |
| `REQ-003` | `AC-003` | §2.2, §3.4 | `titlebar_is_44px_with_drag_region_on_free_space` | `T-008` |
| `REQ-004` | `AC-004` | §2.2, §3.2 | `titlebar_renders_right_controls_and_no_traffic_lights_on_windows_and_linux` | `T-009` |
| `REQ-005` | `AC-005` | §2.2, §3.2 | `titlebar_renders_left_traffic_lights_exclusively_on_macos` | `T-010` |
| `REQ-006` | `AC-006` | §1.5, §2.2, §4.3 | `panel_shortcuts_toggle_library_sheetlist_and_inspector_independently_across_keyboards` | `T-011` |
| `REQ-007` | `AC-007` | §2.2, §3.2, §4.4 | `concentration_mode_collapses_all_peripherals_and_restores_exact_previous_panels` | `T-012` |
| `REQ-008` | `AC-008` | §2.2, §5 | `command_palette_opens_on_mod_k_filters_and_executes_theme_language_and_panel_actions` | `T-013` |
| `REQ-009` | `AC-009` | §0, §1.3, §2.2 | `theme_switching_updates_root_dataset_without_reload_and_enforces_no_emojis_and_tabular_nums` | `T-006` |
| `REQ-010` | `AC-010` | §1.2, §2.1, §2.2 | `i18n_loads_all_19_locales_with_regional_to_base_to_english_fallback` | `T-005` |
| `REQ-011` | `AC-011` | §1.4, §3.1, §4.1 | `settings_store_persists_and_reloads_theme_locale_and_layout_atomically` | `T-003` |
| `REQ-012` | `AC-012` | §1.4, §3.2, §4.2 | `settings_store_recovers_silently_from_missing_or_corrupt_json_and_uses_bak_when_valid` | `T-002` |
| `REQ-013` | `AC-013` | §3.3, §4.3 | `failed_settings_write_returns_recoverable_app_error_keeps_session_state_and_shows_sonner_toast` | `T-007` |

---

## 9. Checklist de Salida de Fase 4

- [x] Todos los requisitos de `spec.md` (`REQ-001` a `REQ-013`) están cubiertos en arquitectura, contratos, pruebas y matriz de trazabilidad.
- [x] Todas las rutas de archivo y nombres de API están anclados con `[repo]`, `[spec]` o `[contrato]`.
- [x] Cero marcadores `[SUPOSICIÓN — verificar]` sin ancla.
- [x] Decisiones abiertas (`R-02`, `D-01`) listadas con responsable humano y plazo antes de codificar.
- [x] El plan no contiene código de implementación.
- [x] Matriz de trazabilidad completa presente en §8.
