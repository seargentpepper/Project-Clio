<h1 align="center">Clio</h1>

**Clio es un estudio de escritura local, gratuito y de código abierto para autores de ficción, ensayistas e investigadores académicos, construido sobre Tauri v2 + Rust y React 19, que sustituye a Electron por una base nativa y hereda la semilla conceptual de NEO.**

<p align="center">
  Convierte carpetas de archivos Markdown + YAML en una biblioteca organizada de hojas, con edición híbrida, exportación desacoplada y la garantía de que ninguna palabra escrita se pierde.
</p>

<p align="center">
  <img alt="Versión 1.0.0 — Etapas 0 a 6 Completadas" src="https://img.shields.io/badge/versión-1.0.0%20(Etapas%200--6%20completadas)-brightgreen?style=flat-square">
  <img alt="Tauri v2 + Rust" src="https://img.shields.io/badge/Tauri%20v2%20%2B%20Rust-Native%20Desktop-b7410e?style=flat-square">
  <img alt="Sin Electron, sin nube" src="https://img.shields.io/badge/Diferenciador-Sin%20Electron%20%C2%B7%20Sin%20nube-fff100?style=flat-square&labelColor=1e1e1e">
  <img alt="Frontend React 19" src="https://img.shields.io/badge/Frontend-React%2019-blue?style=flat-square">
</p>

> **Estado del proyecto:** **Etapas 0 a 6 completadas (`v1.0.0-stage6`) y carpeta legada `neo/` retirada al 100%.** Estudio nativo Tauri v2 + Rust con carpetas reales `.md` + YAML, editor híbrido `CodeMirror 6`, 3 paneles redimensionables, lista virtualizada, Drag & Drop + seriación, filtros inteligentes, Modo *Glue*, Inspector de 4 pestañas, Tablero de Corcho, Editor Dividido, *Snapshots* diferenciales, *Darlings*, motor editorial local con `Quick Export Popover` (`Ctrl/Cmd+6`) para 7 formatos + citas `.bib`, corrector ortográfico nativo bajo demanda (`F7` sobre `spellbook`), respaldos `.zip` diarios rotativos, migrador no destructivo de NEO + importador `.docx`/`.txt`/`.md`, estantería visual (*Bookshelf*) y zoom independiente. Landing page estática: [docs/landing.html](./docs/landing.html).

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

 El detalle está en [Clio.md](./Clio.md).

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

### A. Modelo de datos y persistencia (`src-tauri/src/services/settings_store.rs`, `workspace_service.rs`)

1. La fuente de verdad del texto es el disco; Rust posee el índice y el frontend solo refleja estado (ver [docs/contracts/state.md](./docs/contracts/state.md)).
2. `SettingsStore` escribe con archivo temporal + `sync_all` y rota un `.bak`; ante configuración ausente o corrupta recupera sin error visible.
3. `write_fingerprints.rs` registra huellas SHA-256 de las escrituras propias para distinguirlas de cambios externos.
4. **Por qué importa:** un corte de energía durante el guardado nunca deja el manuscrito en un estado intermedio.

### B. Puente IPC tipado (`src-tauri/src/commands/`, `src/ipc/bindings.ts`, `src/bridge/clioBridge.ts`)

1. Hay 41 comandos IPC activos (`v1`) y 4 eventos tipados (`fs://workspace-delta`, `fs://conflict-resolved`, `export://progress`, `import://progress`); el contrato único vive en [docs/contracts/ipc.md](./docs/contracts/ipc.md).
2. `tauri-specta` autogenera `bindings.ts`; ningún componente llama `invoke()` directamente.
3. Todo error cruza como `AppError` serializable ([docs/error-taxonomy.md](./docs/error-taxonomy.md)); está prohibido `unwrap()`, `expect()` y `panic!()` en comandos.
4. **Por qué importa:** los tipos TypeScript no pueden divergir del backend Rust, y un fallo nunca cierra la ventana.

### C. Motores internos (`src-tauri/src/services/`)

1. `markdown_parser.rs` (`pulldown-cmark` + `serde_yml`) separa frontmatter y cuerpo.
2. `order_resolver.rs`, `ignore_rules.rs` y `path_guard.rs` resuelven orden manual, exclusiones y rutas permitidas.
3. `export/`, `spell_service.rs`, `backup_service.rs`, `import_service.rs` y `locale_detector.rs` operan 100% en local de forma atómica.
4. **Por qué importa:** la lógica de dominio es testeable en aislamiento y no depende de la ventana.

### D. Seguridad y capabilities (`src-tauri/capabilities/default.json`, `path_guard.rs`, `cloud_guard.rs`)

1. Las capabilities de Tauri se declaran mínimas y auditadas en Fase 7.
2. `path_guard.rs` impide que una ruta recibida por IPC escape del workspace abierto.
3. Todo bloque `unsafe` debe registrarse en [docs/unsafe-register.md](./docs/unsafe-register.md) (hoy: 0 bloques `unsafe`).
4. **Por qué importa:** una interfaz comprometida no debe leer ni borrar archivos fuera de la biblioteca del autor.

---

## 4. Estructura Completa de Carpetas y Archivos

```text
Project-Clio/
├── README.md                    # Este documento
├── index.html                   # Entrada de la aplicación Vite + React 19
├── package.json                 # Dependencias y scripts frontend / Tauri
├── vite.config.ts               # Configuración de Vite y Vitest
├── tsconfig.json                # Configuración TypeScript estricta
├── playwright.config.ts         # Configuración E2E (Playwright)
├── CONTRIBUTING.md              # Guía de contribución (flujo SDD)
├── CODE_OF_CONDUCT.md           # Código de conducta
├── SECURITY.md                  # Política de reporte de vulnerabilidades
├── LICENSE                      # MIT de Clio
├── THIRD-PARTY-LICENSES.md      # Atribuciones a NEO (MIT), fuentes y diccionarios
├── CHANGELOG.md                 # Historial técnico por iteración
├── AGENTS.md                    # Reglas e invariantes para desarrolladores y agentes IA
├── Clio.md                      # Arquitectura y visión actual del producto
├── src/                         # Frontend React 19 + TypeScript
│   ├── main.tsx                 # Punto de entrada del cliente web
│   ├── components/              # bookshelf/, command/, corkboard/, editor/, export/, shell/
│   ├── editor/                  # Lienzo imperativo CodeMirror 6 y extensiones
│   ├── ipc/bindings.ts          # Tipos generados automáticamente por tauri-specta
│   ├── bridge/clioBridge.ts     # Único cliente autorizado hacia IPC
│   ├── store/                   # Stores Zustand (app, workspace, editor, glue, export, spell…)
│   ├── i18n/                    # 19 catálogos de idioma y cadena de respaldo
│   ├── styles/tokens.css        # Tokens cromáticos, temas y escalado de zoom
│   ├── assets/fonts/            # Tipografías OFL y licencias originales
│   └── __tests__/               # 44 suites de pruebas Vitest
├── src-tauri/                   # Backend nativo Tauri v2 + Rust
│   ├── Cargo.toml               # Manifiesto de crates Rust
│   ├── tauri.conf.json          # Ventana, CSP y empaquetado de recursos
│   ├── build.rs                 # AppManifest de permisos IPC
│   ├── src/commands/            # app, workspace, export, spell, backup, import
│   ├── src/services/            # 18 módulos + subpaquete export/ (PDF, EPUB, DOCX, etc.)
│   ├── src/models/              # settings, workspace, export, stage6
│   ├── capabilities/            # Permisos mínimos declarados (default.json)
│   ├── resources/dictionaries/  # Diccionarios Hunspell abiertos (da, hu, uk + licencias)
│   └── target/                  # Generada (.gitignore)
├── e2e/                         # Pruebas E2E Playwright
├── docs/                        # Gobernanza SDD y contratos
│   ├── constitution.md          # Principios innegociables
│   ├── contracts/               # ipc.md y state.md
│   ├── reports/                 # iteration-0.md .. iteration-6.md
│   ├── specs/                   # Índice y especificaciones por etapa
│   ├── templates/               # Plantillas de fase SDD
│   ├── landing.html             # Landing page estática del repositorio
│   ├── debt-register.md         # Deuda técnica
│   ├── unsafe-register.md       # Registro de bloques unsafe
│   ├── error-taxonomy.md        # Taxonomía AppError serializable
│   └── neo-retirement.md        # Registro histórico del retiro completo de neo/
├── skills/                      # Guías SDD, UI-Skills y catálogo de habilidades
├── stacks/tauri.md              # Directivas técnicas Tauri v2 + Rust + Frontend
├── node_modules/                # Generada (.gitignore)
└── dist/                        # Generada (.gitignore)
```

> **Nota sobre tamaño en disco:** `src-tauri/target/`, `node_modules/` y `dist/` están ignoradas en `.gitignore`. Para liberar caché de Rust, ejecuta `cargo clean --manifest-path src-tauri/Cargo.toml` sin afectar el código fuente.

---

## 5. Puesta en Marcha y Comandos de Desarrollo

### Requisitos previos

- **Node.js** 20 o superior y **npm**.
- **Rust / Cargo** estable (edición 2021).
- **WebView2** en Windows, o las dependencias WebKitGTK en Linux ([guía de Tauri](https://v2.tauri.app/start/prerequisites/)).
- **MSVC Build Tools** en Windows.

### 1. Aplicación nativa de escritorio

```bash
npm install
npm run tauri dev
```

Esto compila el backend Rust, inicia Vite y abre la ventana nativa sin bordes de 1024×640 mínimo.
*(Si Vite informa que el puerto está ocupado, detén la otra instancia de `npm run dev`.)*

### 2. Solo interfaz web (vista previa rápida)

```bash
npm run dev
```

Inicia Vite en el navegador; los comandos IPC no responden sin el host Tauri.

### 3. Verificación y pruebas

```bash
npm run typecheck   # TypeScript estricto
npm test            # Vitest
npm run build       # Compilación de producción Vite
npm run test:e2e    # Playwright
cargo test --manifest-path src-tauri/Cargo.toml
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo fmt --manifest-path src-tauri/Cargo.toml --check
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
| `0.4.0-stage3` — Etapa 3 Tres Paneles + Filtros + *Glue* | `✅ Cerrada` | Columnas redimensionables · lista virtualizada · Drag & Drop y seriación por carpeta · filtros inteligentes persistentes · Modo *Glue* y *Split at Cursor*. |
| `0.5.0-stage4` — Etapa 4 Inspector + Corkboard + Split + Snapshots + Darlings | `✅ Cerrada` | Inspector de 4 pestañas · Tablero de Corcho · Editor Dividido editable · Snapshots con `@codemirror/merge` · bandeja lateral *Darlings*. |
| `0.6.0-stage5` — Etapa 5 Motor Editorial + Quick Export Popover | `✅ Cerrada` | Quick Export Popover (`Ctrl/Cmd+6`) · PDF nativo (A4/Letter/KDP) · EPUB 3 · DOCX (OpenXML + Pandoc opcional) · HTML · RTF · Markdown/TextBundle/TextPack · TXT · citas `.bib` (APA 7/MLA/Chicago). |
| **`1.0.0-stage6` — Etapa 6 Ortografía, Respaldos, Migrador NEO y Cierre** | `✅ Actual` | Ortografía nativa bajo demanda (`F7`, `spellbook`) · respaldos diarios `.zip` (14 días) · migrador NEO + importador `.docx`/`.txt`/`.md` · Estantería (*Bookshelf*) · zoom independiente · retiro definitivo de `neo/`. |

### Hecho vs. por hacer

- [x] Documentación rectora, contratos y registros de gobernanza.
- [x] Cascarón de interfaz con barra de título, paneles, atajos y temas (Etapa 0).
- [x] Persistencia de ajustes con escritura atómica y recuperación (Etapa 0).
- [x] Catálogos de 19 idiomas y fuentes con licencias preservadas (Etapa 0).
- [x] Lectura de carpetas reales `.md` + YAML, índice en Rust y vigilancia de cambios (Etapa 1).
- [x] Editor híbrido `CodeMirror 6` con *Markdown XL*, autoguardado atómico y resolución no destructiva de conflictos (Etapa 2).
- [x] Paneles redimensionables, Drag & Drop/seriación, filtros inteligentes y Modo *Glue* (Etapa 3).
- [x] Inspector de 4 pestañas, Corkboard, Split View, Snapshots y Darlings (Etapa 4).
- [x] Exportación local desacoplada a PDF, EPUB 3, DOCX, HTML, RTF, Markdown/TextBundle/TextPack y TXT con citas `.bib` (Etapa 5).
- [x] Corrector ortográfico local (`F7`), respaldos `.zip`, migrador NEO, importador `.docx`/`.txt`/`.md`, Estantería, zoom independiente y retiro total de `neo/` (Etapa 6).
- [ ] Vistas verticales y móviles (`DEBT-001`, fase futura post-v1.0).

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
