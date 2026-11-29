# CHANGELOG — Proyecto Clio

Todos los cambios notables del proyecto, requisitos cubiertos por iteración y retiros verificados de código legado de `neo/` se documentan en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

---

## [0.1.0-stage0] — 2026-11-29 (Iteración 0 — Etapa 0 Completada)

### Añadido (`clio/`)
- **Núcleo Tauri v2 + Rust (`clio/src-tauri/`):**
  - Ventana nativa sin bordes (`decorations: false`, `minWidth: 1024`, `minHeight: 640`) y persistencia de geometría con `tauri-plugin-window-state` (`REQ-002`, `REQ-011`).
  - `SettingsStore` con escritura atómica (`NamedTempFile` + `sync_all`), rotación `.bak` y recuperación silenciosa ante configuración ausente o corrupta (`REQ-011`, `REQ-012`).
  - Comandos IPC asíncronos `app_bootstrap` (`v1`) y `settings_update` (`v1`) sobre `spawn_blocking`, `AppError` serializable y autogeneración TypeScript con `tauri-specta` (`REQ-001`, `REQ-013`).
- **Cascarón Interactivo React 19 + Tailwind v4 (`clio/src/`):**
  - Barra superior unificada de `44 px` estilo Apple/Ulysses con arrastre seguro y controles derechos en Windows/Linux vs semáforo izquierdo exclusivo en macOS (`REQ-003`, `REQ-004`, `REQ-005`).
  - Layout horizontal memoizado de 3 paneles (`LibrarySidebar`, `SheetListPane`, `EditorStage`) + `InspectorDrawer` con atajos internacionales `Ctrl/Cmd+1/2/4` (`REQ-006`) y Modo Concentración `Ctrl/Cmd+3` con restauración exacta de paneles previos (`REQ-007`).
  - Paleta rápida `Ctrl/Cmd+K` sobre `cmdk` + Radix Dialog (`REQ-008`), avisos no bloqueantes con `sonner` (`REQ-013`), temas `Light` / `Paper` / `Night` con contadores `tabular-nums` sin animaciones de odómetro (`REQ-009`) y los 19 catálogos de idioma migrados con cadena de respaldo `regional → base → en` (`REQ-010`).

### Retirado de `neo/` (Lote 0 — `docs/neo-retirement.md`)
- Registrado commit semilla de origen de `hughhowey/neo`: `7366b41f5a21d90b049e0408f250a42da056c900` (licencia MIT preservada en `neo/LICENSE` y `clio/src/assets/fonts/LICENSE-*.txt`).
- Eliminados artefactos del **Lote 0** tras extraer fuentes, idiomas y tokens cromáticos a `clio/`: `neo/.git`, `neo/Claude outputs/`, `neo/.github/`, `neo/build/`, `neo/.oxlintrc.json`, `neo/.gitignore`, `neo/CONTRIBUTING.md`, `neo/TUTORIAL.md`, `neo/whats-new.json`, `neo/TRANSLATING.md`, scripts exclusivos de release/empaquetado Electron, `neo/fonts/`, `neo/locales/`, `neo/i18n.js`, `neo/styles.css`, `neo/preload.js`, `neo/index.html`, `neo/app/startup.js`, `neo/package.json` y `neo/package-lock.json`.
- Conservados intactos bajo `DEBT-002`: `neo/pocket/`, `neo/art.js`, `neo/app/screenplay.js` y Lotes 1–6.

---

## [Pre-0.1.0] — Preparación SDD

### Fase 0 — Preparación Spec-Driven Development (SDD)
- Definida la visión ejecutiva, stack oficial y hoja de ruta escalonada (Etapas 0 a 6) en `Clio.md`.
- Incorporada la metodología SDD de 8 fases en `Spec-Driven Development (SDD).md`.
- Creada la estructura documental y de gobernanza del proyecto:
  - Contexto raíz y directivas de stack: `AGENTS.md`, `docs/constitution.md`, `stacks/tauri.md`.
  - Contratos y registros anti-deuda: `docs/contracts/ipc.md`, `docs/contracts/state.md`, `docs/error-taxonomy.md`, `docs/unsafe-register.md`, `docs/debt-register.md`.
  - Plan de eliminación progresiva de código legado: `docs/neo-retirement.md`.
  - Directorios y plantillas operativas de iteración: `docs/specs/`, `docs/reports/`, `docs/templates/`.
- Sin código fuente generado todavía; `neo/` permanece intacto como referencia hasta el cierre de gates por etapa.
