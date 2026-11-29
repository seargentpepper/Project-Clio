<h1 align="center">Clio</h1>

**Clio es un estudio de escritura local, gratuito y de código abierto para autores de ficción, ensayistas e investigadores académicos, construido sobre Tauri v2 + Rust y React 19, que sustituye a Electron por una base nativa y hereda la semilla conceptual de NEO.**

<p align="center">
  Convierte carpetas de archivos Markdown + YAML en una biblioteca organizada de hojas, con edición híbrida, exportación desacoplada y la garantía de que ninguna palabra escrita se pierde.
</p>

<p align="center">
  <img alt="Versión 0.4.0-stage3 (Etapa 3 completada)" src="https://img.shields.io/badge/versión-0.4.0--stage3%20(Etapa%203%20completada)-green?style=flat-square">
  <img alt="Tauri v2 + Rust" src="https://img.shields.io/badge/Tauri%20v2%20%2B%20Rust-Native%20Desktop-b7410e?style=flat-square">
  <img alt="Sin Electron, sin nube" src="https://img.shields.io/badge/Diferenciador-Sin%20Electron%20%C2%B7%20Sin%20nube-fff100?style=flat-square&labelColor=1e1e1e">
  <img alt="Frontend React 19" src="https://img.shields.io/badge/Frontend-React%2019-blue?style=flat-square">
</p>

> **Nota:** el proyecto está en desarrollo activo (pre-alfa). Las **Etapas 0, 1, 2 y 3 están completadas**: cuenta con ventana nativa Tauri v2, gestión de carpetas reales `.md` + YAML con vigilancia en tiempo real, editor híbrido `CodeMirror 6`, columnas redimensionables, lista virtualizada, Drag & Drop + seriación por carpeta, filtros inteligentes persistentes y Modo *Glue* con *Split at Cursor*. Aún no hay instalador publicado. Landing page: [index.html](./index.html).

---

## 1. Propósito y Lugar en el Ecosistema Ulysses / Scrivener / NEO

Quien escribe un libro largo o una tesis choca rápido con tres problemas:

1. **Las herramientas con biblioteca propia encierran el texto:** Ulysses y Scrivener guardan el manuscrito en formatos que solo ellos leen bien; Ulysses solo existe en macOS/iOS y Scrivener es de pago.
2. **Las herramientas de texto plano no organizan:** un editor Markdown sobre 300 archivos sueltos no ofrece lista de hojas, filtros ni unión continua de capítulos.
3. **Las apps Electron pesan y pierden datos ante un cierre brusco:** una escritura no atómica puede dejar un archivo de 0 bytes si el proceso muere a mitad de guardado.

**Clio** resuelve el tramo **biblioteca → edición → exportación** de un manuscrito:
- **Propiedad del texto:** cada hoja es un archivo `.md` con frontmatter YAML en tu disco; sin base de datos propietaria como fuente de verdad.
- **Cero pérdida de palabras:** escrituras atómicas (`NamedTempFile` + `sync_all`), rotación `.bak` y resolución no destructiva de conflictos.
- **Arquitectura nativa sin Electron:** Tauri v2 + Rust para disco, índice y exportación; React 19 solo pinta la interfaz.

La fórmula de diseño es **94% Ulysses + 3% Scrivener + 3% Esencia NEO**. El detalle está en [Clio.md](./Clio.md).

### Perfiles de usuario ideal

| Perfil | Qué obtiene de Clio |
|---|---|
| Novelista o autor de series | Unión continua de hojas (*Glue*), Corkboard por sinopsis, instantáneas locales |
| Investigador o tesista | Citas con `hayagriva`, exportación con `Typst`/`Pandoc`, separación entre redacción y maquetación |
| Ensayista y periodista | Modo Concentración, contadores sobrios, temas `Light` / `Paper` / `Night` |
| Usuario de Windows o Linux que envidia Ulysses | Flujo de tres paneles sin hardware Apple |
| Escritor que desconfía de la nube | Carpetas locales, sin cuenta, sin telemetría; se detectan carpetas sincronizadas (`cloud_guard.rs`) |
| Desarrollador Rust/React open-source | Proyecto con especificaciones SDD, contratos IPC tipados y registro de deuda público |

*Clio no es para ti si necesitas colaboración en tiempo real, sincronización propia o una versión móvil: esos casos están fuera de alcance (`DEBT-001`).*

---

## 2. Flujo de Trabajo (Workflow)

```text
  [1. Carpeta real]        [2. Índice en Rust]        [3. Editor híbrido]
  • .md + YAML             • Vigilancia (notify)      • CodeMirror 6
  • .clio/ ignorado        • Orden y filtros          • Markdown XL
  • Detección de nube      • Huellas de escritura     • Guardado atómico
               │                      │                       │
               └──────────────────────┬───────────────────────┘
                                      ▼
  [4. Organización] ─────────────────► [5. Exportación]
  • Corkboard, Split View              • Typst / Pandoc
  • Snapshots, Darlings                • PDF, EPUB, DOCX por hoja de estilo
```

Las etapas 0, 1 y 2 están cerradas y verificadas; la Etapa 3 está en curso (ver sección 6).

### Cómo funciona la interfaz

- **Biblioteca (`Ctrl/Cmd+1`)**: panel izquierdo con carpetas reales y grupos (`LibrarySidebar.tsx`).
- **Lista de Hojas (`Ctrl/Cmd+2`)**: panel central con los archivos `.md` de la carpeta activa (`SheetListPane.tsx`).
- **Editor (siempre visible)**: lienzo híbrido `CodeMirror 6` (*Markdown XL*, tipografía inteligente por idioma, *Typewriter*, *Focus Mode*, búsqueda `Ctrl+F/H`, modo Vim y autoguardado atómico en `EditorStage.tsx` / `EditorCanvas.tsx`).
- **Inspector (`Ctrl/Cmd+4`)**: cajón derecho preparado para notas, metadatos y snapshots (`InspectorDrawer.tsx`, Etapa 4).
- **Modo Concentración (`Ctrl/Cmd+3`)**: oculta todo salvo el editor y restaura los paneles previos al salir.
- **Paleta rápida (`Ctrl/Cmd+K`)**: acciones, temas, idiomas y ajustes de escritura con `cmdk` (`CommandPalette.tsx`).

---

## 3. Cómo Funciona por Dentro (Guía de Arquitectura)

Esta sección resume los invariantes técnicos del código para que cualquier desarrollador o agente LLM entienda dónde vive cada responsabilidad sin recorrer todo el repositorio a ciegas.

### A. Modelo de datos y persistencia (`clio/src-tauri/src/services/settings_store.rs`, `workspace_service.rs`)

1. La fuente de verdad del texto es el disco; Rust posee el índice y el frontend solo refleja estado (ver [docs/contracts/state.md](./docs/contracts/state.md)).
2. `SettingsStore` escribe con archivo temporal + `sync_all` y rota un `.bak`; ante configuración ausente o corrupta recupera sin error visible.
3. `write_fingerprints.rs` registra huellas SHA-256 de las escrituras propias para distinguirlas de cambios externos.
4. **Por qué importa:** un corte de energía durante el guardado nunca deja el manuscrito en un estado intermedio.

### B. Puente IPC tipado (`clio/src-tauri/src/commands/`, `clio/src/ipc/bindings.ts`, `clio/src/bridge/clioBridge.ts`)

1. Hay 10 comandos IPC activos (`app_bootstrap`, `settings_update`, `workspace_open`, `fs_create_folder`, `fs_create_sheet`, `fs_rename_item`, `fs_trash_item`, `sheet_read_preview`, `sheet_read`, `sheet_save`) y 2 eventos (`fs://workspace-delta`, `fs://conflict-resolved`); el contrato único vive en [docs/contracts/ipc.md](./docs/contracts/ipc.md).
2. `tauri-specta` autogenera `bindings.ts`; ningún componente llama `invoke()` directamente.
3. Todo error cruza como `AppError` serializable ([docs/error-taxonomy.md](./docs/error-taxonomy.md)); está prohibido `unwrap()`, `expect()` y `panic!()` en comandos.
4. **Por qué importa:** los tipos TypeScript no pueden divergir del backend Rust, y un fallo nunca cierra la ventana.

### C. Motores internos (`clio/src-tauri/src/services/`)

1. `markdown_parser.rs` (`pulldown-cmark` + `serde_yml`) separa frontmatter y cuerpo.
2. `order_resolver.rs`, `ignore_rules.rs` y `path_guard.rs` resuelven orden manual, exclusiones y rutas permitidas.
3. `locale_detector.rs` elige el idioma entre 19 catálogos con cadena de respaldo `regional → base → en`.
4. **Por qué importa:** la lógica de dominio es testeable en aislamiento y no depende de la ventana.

### D. Seguridad y capabilities (`clio/src-tauri/capabilities/default.json`, `path_guard.rs`, `cloud_guard.rs`)

1. Las capabilities de Tauri se declaran mínimas; la auditoría `check-capabilities` está prevista en Fase 7.
2. `path_guard.rs` impide que una ruta recibida por IPC escape del workspace abierto.
3. Todo bloque `unsafe` debe registrarse en [docs/unsafe-register.md](./docs/unsafe-register.md).
4. **Por qué importa:** una interfaz comprometida no debe leer ni borrar archivos fuera de la biblioteca del autor.

---

## 4. Estructura Completa de Carpetas y Archivos

```text
Project-Clio/
├── README.md                    # Este documento
├── index.html                   # Landing page estática del proyecto
├── CONTRIBUTING.md              # Guía de contribución (flujo SDD)
├── CODE_OF_CONDUCT.md           # Código de conducta
├── SECURITY.md                  # Política de reporte de vulnerabilidades
├── LICENSE                      # MIT de Clio
├── THIRD-PARTY-LICENSES.md      # Atribución a NEO (MIT) y fuentes
├── CHANGELOG.md                 # Historial por iteración
├── AGENTS.md                    # Reglas para desarrolladores y agentes IA
├── Clio.md                      # Visión ejecutiva y etapas 0 a 6
├── Spec-Driven Development (SDD).md  # Metodología obligatoria de 8 fases
├── UI-Skills.md                 # Reglas de diseño de interfaz
├── clio/                        # Aplicación
│   ├── src/                     # Frontend React 19
│   │   ├── components/          # shell/ (paneles, TitleBar) y command/
│   │   ├── ipc/bindings.ts      # Tipos generados por tauri-specta
│   │   ├── bridge/              # Único cliente que llama a IPC
│   │   ├── store/appStore.ts    # Estado de UI (zustand)
│   │   ├── i18n/                # Catálogos y cadena de respaldo
│   │   ├── styles/tokens.css    # Tokens y temas
│   │   └── __tests__/           # 10 archivos Vitest
│   ├── src-tauri/               # Backend Rust
│   │   ├── src/commands/        # app.rs, workspace.rs
│   │   ├── src/services/        # 11 servicios de dominio
│   │   ├── src/models/          # settings.rs, workspace.rs
│   │   ├── capabilities/        # Permisos de Tauri
│   │   └── target/              # Generada (.gitignore)
│   ├── e2e/                     # Playwright
│   ├── node_modules/            # Generada (.gitignore)
│   └── dist/                    # Generada (.gitignore)
├── docs/                        # Gobernanza SDD
│   ├── constitution.md          # Principios innegociables
│   ├── contracts/               # ipc.md y state.md
│   ├── specs/                   # etapa-0/ y etapa-1/ (spec, plan, tasks)
│   ├── reports/                 # iteration-0.md
│   ├── templates/               # Plantillas de fase
│   ├── debt-register.md         # Deuda técnica
│   ├── unsafe-register.md       # Bloques unsafe
│   ├── error-taxonomy.md        # Errores serializables
│   └── neo-retirement.md        # Plan de retiro de neo/
├── stacks/tauri.md              # Reglas de Tauri v2 + Rust
├── stitch_ui_clone_app/         # Prototipos visuales conceptuales
└── neo/                         # Semilla legada en retiro (no se edita)
```

> **Nota sobre tamaño en disco:** `target/`, `node_modules/` y `dist/` están ignoradas en `.gitignore`. Para liberar caché de Rust, ejecuta `cargo clean` dentro de `clio/src-tauri/` sin afectar el código fuente.

---

## 5. Puesta en Marcha y Comandos de Desarrollo

### Requisitos previos

- **Node.js** 20 o superior y **npm**.
- **Rust / Cargo** estable (edición 2021).
- **WebView2** en Windows, o las dependencias WebKitGTK en Linux ([guía de Tauri](https://v2.tauri.app/start/prerequisites/)).
- **MSVC Build Tools** en Windows.

### 1. Aplicación nativa de escritorio

```bash
cd clio
npm install
npm run tauri dev
```

Esto compila el backend Rust, inicia Vite y abre la ventana nativa sin bordes de 1024×640 mínimo.
*(Si Vite informa que el puerto está ocupado, detén la otra instancia de `npm run dev`.)*

### 2. Solo interfaz web (vista previa rápida)

```bash
cd clio
npm run dev
```

Inicia Vite en el navegador; los comandos IPC no responden sin el host Tauri.

### 3. Verificación y pruebas

```bash
npm run typecheck   # TypeScript estricto
npm test            # Vitest
npm run test:e2e    # Playwright
cargo test --workspace                                  # dentro de clio/src-tauri
cargo clippy --workspace --all-targets -- -D warnings   # sin advertencias
cargo fmt --check
```

*El primer `cargo` descarga y compila cientos de crates; puede tardar varios minutos.*

---

## 6. Estado de Madurez y Hoja de Ruta

| Versión / Hito | Estado | Qué incluye |
|---|---|---|
| `Pre-0.1.0` — Preparación SDD | `✅ Cerrada` | Visión y stack · metodología de 8 fases · constitución, contratos y registros · plan de retiro de `neo/`. |
| `0.1.0-stage0` — Etapa 0 Cascarón | `✅ Cerrada` | Ventana Tauri sin bordes · 3 paneles + inspector · paleta `Ctrl/Cmd+K` · 3 temas · 19 idiomas · ajustes atómicos. |
| `0.1.0-stage1` — Etapa 1 Motor de archivos | `✅ Cerrada` | Carpetas Markdown/YAML reales · vigilancia `notify` · índice `DashMap` · papelera del SO · protección *cloud placeholders*. |
| `0.3.0-stage2` — Etapa 2 Lienzo `CodeMirror 6` | `✅ Cerrada` | Editor híbrido *Markdown XL* · tipografía inteligente · *Typewriter/Focus* · modo Vim · autoguardado atómico + rescate de conflictos. |
| **`0.4.0-stage3` — Etapa 3 Tres Paneles + Filtros + *Glue*** | `✅ Actual` | Columnas redimensionables · lista virtualizada · Drag & Drop y seriación por carpeta · filtros inteligentes persistentes · Modo *Glue* y *Split at Cursor*. |
| **Etapas 4–5 — Estructura y publicación** | `🔜 Próximo` | Inspector YAML · Corkboard · Split View · Snapshots · Darlings · exportación `Typst`/`Pandoc`. |
| **Etapa 6 — Pulido** | `🔜 Próximo` | Ortografía con `spellbook` · respaldos · migrador de bibliotecas NEO · retiro total de `neo/`. |

### Hecho vs. por hacer

- [x] Documentación rectora, contratos y registros de gobernanza.
- [x] Cascarón de interfaz con barra de título, paneles, atajos y temas (Etapa 0).
- [x] Persistencia de ajustes con escritura atómica y recuperación (Etapa 0).
- [x] Catálogos de 19 idiomas y fuentes con licencias preservadas (Etapa 0).
- [x] Lectura de carpetas reales `.md` + YAML, índice en Rust y vigilancia de cambios (Etapa 1).
- [x] Editor híbrido `CodeMirror 6` con *Markdown XL*, autoguardado atómico y resolución no destructiva de conflictos (Etapa 2).
- [x] Paneles redimensionables, Drag & Drop/seriación, filtros inteligentes y Modo *Glue* (Etapa 3).
- [ ] Corkboard, Split View, Snapshots y Darlings (Etapa 4).
- [ ] Exportación a PDF/EPUB/DOCX (Etapa 5).
- [ ] Instaladores firmados para Windows, macOS y Linux (Etapa 6).
- [ ] Vistas verticales y móviles (`DEBT-001`, post-Etapa 6).

---

## 7. Documentación Relacionada

- [CONTRIBUTING.md](./CONTRIBUTING.md) — Cómo proponer cambios respetando el ciclo SDD.
- [CHANGELOG.md](./CHANGELOG.md) — Historial técnico y retiros de `neo/` por iteración.
- [AGENTS.md](./AGENTS.md) — Reglas de oro e invariantes para desarrolladores y agentes IA.
- [Clio.md](./Clio.md) — Visión ejecutiva, stack y plan de las etapas 0 a 6.
- [docs/constitution.md](./docs/constitution.md) — Principios innegociables de producto y calidad.
- [docs/debt-register.md](./docs/debt-register.md) — Deuda técnica explícita y su iteración objetivo.
- [LICENSE](./LICENSE) — MIT; atribuciones en [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md).
- [NEO](https://github.com/hughhowey/neo) — Proyecto original de Hugh Howey que inspira la semilla de Clio.
