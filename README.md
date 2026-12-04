<h1 align="center">Clio</h1>

**Clio es un estudio de escritura local, gratuito, privado y de código abierto para novelistas, ensayistas e investigadores académicos, construido sobre Tauri v2 + Rust y React 19 + CodeMirror 6.**

<p align="center">
  Convierte tus carpetas reales de Markdown + YAML en un estudio completo de redacción, organización visual y publicación local — sin nube obligatoria, sin cuentas, sin Electron y con la garantía de no perder jamás una sola palabra.
</p>

<p align="center">
  <img alt="Versión v1.1.0-rc.1 — Etapas 0 a 10 Completadas" src="https://img.shields.io/badge/versión-v1.1.0--rc.1%20(Etapas%200--10)-brightgreen?style=flat-square">
  <img alt="Tauri v2 + Rust" src="https://img.shields.io/badge/Tauri%20v2%20%2B%20Rust-Native%20Desktop-b7410e?style=flat-square">
  <img alt="Sin Electron · Privacidad local" src="https://img.shields.io/badge/Diferenciador-Sin%20Electron%20%C2%B7%20100%25%20Local-fff100?style=flat-square&labelColor=1e1e1e">
  <img alt="Frontend React 19" src="https://img.shields.io/badge/Frontend-React%2019-blue?style=flat-square">
</p>

> **Qué es hoy (`v1.1.0-rc.1`) y hacia dónde va:** **Etapas 0 a 10 completadas y verificadas** (núcleo `v1.0.0`, estabilización crítica, sesiones temporales multi-directorio, barra de menús homologada, Preferencias `Ctrl+,` en 19 idiomas sin Spanglish y Tablero de tarjetas accionable con menú contextual y lote). La hoja de ruta hacia **`v1.1.0` / `v1.2.0`** continúa en [docs/roadmap-v1.1.md](./docs/roadmap-v1.1.md) con Búsqueda/Reemplazo Global Regex, Fusión (*Merge*), Plantillas, Vista Esquema (*Outliner*), Modo Poesía y múltiples pestañas. Landing page estática: [docs/landing.html](./docs/landing.html).

---

## 1. Propósito: Por Qué Existe Clio

Quien escribe un libro largo, una tesis o una serie de documentación choca rápido con tres límites:

1. **Los editores con biblioteca propietaria encierran tu texto:** formatos cerrados, suscripciones o dependencia exclusiva de macOS.
2. **Los editores de texto plano no estructuran manuscritos:** 200 archivos `.md` sueltos no ofrecen tablero de escenas, vista continua ni maquetación editorial.
3. **Las aplicaciones Electron pesan y arriesgan el borrador:** escrituras no atómicas, alto consumo de RAM en carpetas grandes y cierres bruscos destructivos.

**Qué propone Clio:**
- **Tus archivos siempre son tuyos:** cada hoja es un archivo `.md` estándar con cabecera YAML en tu disco (cero bases de datos propietarias como fuente de verdad).
- **Cero pérdida de palabras:** guardado atómico (`NamedTempFile` + `sync_all`), detección de conflictos externos conservando copias hermanas, papelera del SO, **Versiones guardadas** diferenciales, **Recortes guardados** para texto descartado y respaldos `.zip` en streaming opcionales.
- **Privacidad por diseño en cada sesión:** el estudio arranca limpio sin escanear tu equipo en secreto; desde la **Estantería** izquierda decides en cada sesión qué carpetas montar en paralelo y cuáles soltar sin alterar un byte en disco.
- **Arquitectura nativa Tauri v2 + Rust:** todo I/O, indexado multi-raíz, exportación y ortografía corre en Rust; React 19 + CodeMirror 6 se concentran en una interfaz sobria de escritorio (`>= 1024px`).

El detalle de visión y arquitectura vive en [Clio.md](./Clio.md).

### Perfiles de usuario ideal

| Perfil | Qué obtiene de Clio |
| :--- | :--- |
| Novelista o autor de series | **Tablero de tarjetas** accionable (clic derecho, `⋯`, `Alt+Flechas`, `F2`, selección en lote), **Vista continua** de capítulos y **Versiones guardadas** |
| Investigador o tesista | Exportación local a **PDF, DOCX, EPUB 3, HTML, RTF, Markdown limpio y TXT** con citas `.bib` (**APA 7, MLA, Chicago**) |
| Ensayista y redactor | **Modo Concentración (`Ctrl+3`)**, **Modo Máquina de escribir**, **Modo Enfoque**, **Modo Vim**, temas *Claro / Papel / Noche* y zoom independiente |
| Escritor multilingüe | Ventana de **Preferencias (`Ctrl+,`)** con 19 idiomas reactivos al instante y comillas tipográficas adaptadas al idioma |
| Usuario celoso de su privacidad | Arranque de sesión siempre limpio, montaje simultáneo temporal de múltiples directorios, cero telemetría y cero nube obligatoria |
| Desarrollador Rust / React | Desarrollo estricto **SDD (8 fases)** en [docs/specs/](./docs/specs/README.md), `47` contratos IPC tipados con `tauri-specta` y [registro público de deuda](./docs/debt-register.md) |

*Fuera de alcance actual: colaboración en línea en tiempo real, sincronización cloud propietaria y vistas móviles/verticales `< 1024px` (`DEBT-001` en [docs/debt-register.md](./docs/debt-register.md)).*

---

## 2. Flujo de Trabajo y Capacidades Actuales

```text
  [1. Estantería y Sesión]      [2. Motor Nativo Rust]       [3. Lienzo CodeMirror 6]
  • Arranque limpio privado     • Multi-raíz (root::<id>)    • Markdown XL + %%notas%%
  • N carpetas en paralelo      • Carga perezosa padre→hijo  • Tipografía inteligente
  • Insignias de origen         • Vigilancia (notify)        • Guardado atómico + .bak
               │                          │                             │
               └──────────────────────────┼─────────────────────────────┘
                                          ▼
  [4. Organización Visual] ────────────► [5. Publicación Local (Ctrl+6)]
  • Tablero de tarjetas (clic der., ⋯,   • Previsualización real en vivo
    Alt+Flechas, F2, lote Ctrl/Shift)    • PDF, DOCX, EPUB 3, HTML, RTF,
  • Vista continua · Vista dividida        Markdown limpio y Texto plano
```

### Cómo se navega el estudio

- **Barra de menús homologada:** segunda franja dedicada (**Archivo, Edición, Marcado, Visualización, Proyecto, Ayuda**) operable al 100 % con ratón o teclado (`←`/`→`/`↑`/`↓`, `Enter`, `Escape`) y atajos sincronizados.
- **Estantería izquierda y sesión multi-directorio:** añade uno o varios directorios a la vez en el panel izquierdo, consulta **Todas las hojas** unificadas con insignia de origen y suelta carpetas individualmente cuando termines.
- **Tres columnas adaptables:** **Biblioteca (`Ctrl+1`)**, **Lista de hojas (`Ctrl+2`)**, **Lienzo de escritura** (siempre visible) e **Inspector (`Ctrl+4`)** con metas diarias, propiedades YAML, notas privadas y **Versiones guardadas**.
- **Modos de escritura y organización:** **Modo Concentración (`Ctrl+3`)**, **Tablero de tarjetas** (con menú contextual propio, creación/duplicado posicional, secuenciación sin arrastre y acciones en lote), **Vista continua**, **Vista dividida (`Ctrl+\`)** y **Recortes guardados**.
- **Descubrimiento y ayuda:** **Paleta guiada (`Ctrl+K` / `Ctrl+O`)** con descripciones claras y búsqueda de hojas/carpetas, **Preferencias (`Ctrl+,`)**, **Ortografía bajo demanda (`F7`)** y **Referencia rápida de sintaxis y atajos (`F1`)**.

---

## 3. Cómo Funciona por Dentro (Guía de Arquitectura)

1. **Propiedad del estado y persistencia ([docs/contracts/state.md](./docs/contracts/state.md)):**
   - El disco es la fuente de verdad de cada `.md` y cabecera YAML; Rust mantiene el índice concurrente por raíz (`root_id`) y React solo proyecta vistas.
   - `SettingsStore` (`settings_store.rs`) y el motor de guardado usan escritura temporal + `sync_all` + respaldo `.bak`; `write_fingerprints.rs` evita recargas espurias sobre el cursor.
2. **Frontera IPC tipada ([docs/contracts/ipc.md](./docs/contracts/ipc.md)):**
   - **47 comandos IPC activos (`v1`)** y **4 eventos tipados** (`fs://workspace-delta`, `fs://conflict-resolved`, `export://progress`, `import://progress`), autogenerados en `src/ipc/bindings.ts` mediante `tauri-specta` y consumidos únicamente a través de `src/bridge/clioBridge.ts`.
   - Todos los comandos devuelven `Result<T, AppError>` ([docs/error-taxonomy.md](./docs/error-taxonomy.md)) con prohibición estricta de `unwrap()`, `expect()` o `panic!()` en comandos.
3. **Rendimiento y seguridad (`src-tauri/src/services/`, `capabilities/default.json`):**
   - Carga perezosa de carpetas, filtrado de binarios/multimedia en el *watcher*, respaldos `.zip` en streaming a disco (`opt-in`), detección de *cloud placeholders* (`cloud_guard.rs`), contención de rutas multi-raíz (`path_guard.rs`) y **0 bloques `unsafe`** registrados ([docs/unsafe-register.md](./docs/unsafe-register.md)).

---

## 4. Estructura del Repositorio

```text
Project-Clio/
├── README.md                    # Presentación principal en GitHub (este documento)
├── Clio.md                      # Arquitectura y visión del producto
├── AGENTS.md                    # Reglas operativas e invariantes SDD
├── CHANGELOG.md                 # Historial técnico por iteración
├── CONTRIBUTING.md              # Guía de contribución (flujo SDD)
├── LICENSE / THIRD-PARTY-LICENSES.md / SECURITY.md / CODE_OF_CONDUCT.md
├── .github/workflows/build.yml  # Workflow oficial de compilación y release en GitHub
├── src/                         # Frontend React 19 + TypeScript + Tailwind CSS v4
│   ├── components/              # bookshelf/, command/, corkboard/, editor/, export/, help/, preferences/, shell/
│   ├── editor/                  # CodeMirror 6, Markdown XL, tipografía inteligente, Vista continua
│   ├── bridge/clioBridge.ts     # Único cliente autorizado hacia IPC (con fallback web)
│   ├── ipc/bindings.ts          # Contratos TypeScript generados por tauri-specta
│   ├── store/                   # Stores Zustand (app, workspace, workbenchView, editor, glue, export, inspector, spell)
│   ├── i18n/                    # 19 catálogos de idioma (cobertura 100 % en es/en sin jerga opaca)
│   ├── lib/                     # Catálogo único de atajos (shortcutsCatalog.ts) y bindings globales
│   └── __tests__/               # 56 suites Vitest (+ setup.ts)
├── src-tauri/                   # Backend nativo Tauri v2 + Rust
│   ├── src/commands/            # app, workspace, export, spell, backup, import
│   ├── src/services/            # 19 servicios + export/ (PDF, EPUB, DOCX, HTML, RTF, MD, TXT)
│   ├── src/models/              # Modelos tipados serde + specta
│   ├── capabilities/            # Permisos mínimos declarados (default.json)
│   └── resources/dictionaries/  # Diccionarios Hunspell abiertos
├── e2e/                         # Pruebas E2E Playwright
├── docs/                        # Gobernanza SDD, contratos y verificación
│   ├── constitution.md          # Principios innegociables
│   ├── roadmap-v1.1.md          # Hoja de ruta progresiva (Bloques I–III y Checkpoints UI)
│   ├── checkpoints/             # Guiones de prueba manual de UI (checkpoint-ui-1.md)
│   ├── contracts/               # ipc.md, state.md, audit-v1.0-gaps.md
│   ├── specs/                   # Especificaciones, planes técnicos y tareas (etapa-7..etapa-10)
│   ├── reports/                 # Informes de Gate Fase 7 (iteration-0.md .. iteration-10.md)
│   ├── debt-register.md         # Registro auditable de deuda técnica
│   ├── unsafe-register.md       # Registro de bloques unsafe (0 activos)
│   └── error-taxonomy.md        # Taxonomía AppError serializable
└── skills/                      # SDD, UI-Skills, Build-and-Release-Policy y Autonomous-Workspace-Execution
```

---

## 5. Verificación Local y Política de Compilación (GitHub-Only Releases)

### Requisitos previos para desarrollo y pruebas

- **Node.js** 20 o superior y **npm**.
- **Rust / Cargo** estable (edición 2021).
- **WebView2** en Windows o WebKitGTK en Linux ([prerrequisitos de Tauri v2](https://v2.tauri.app/start/prerequisites/)).

### Comandos permitidos de verificación local (Fases 6–7 SDD)

```bash
npm install

# Frontend
npm run typecheck   # TypeScript estricto (tsc --noEmit)
npm test            # Suite Vitest (56 archivos)
npm run build       # Validación del bundle web estático (tsc -b && vite build)
npm run test:e2e    # Pruebas E2E Playwright

# Backend Rust
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

### Política de compilación final (`skills/Build-and-Release-Policy.md`)

- **Las compilaciones finales y empaquetados (`.exe`, `.msi`, `.dmg`, `.AppImage`) se ejecutan manualmente en GitHub** mediante el workflow [`.github/workflows/build.yml`](./.github/workflows/build.yml) (activación manual por `workflow_dispatch` o al hacer `push` a la rama `release`).
- Los agentes y desarrolladores locales verifican código, tipos, tests y bundle web estático antes de subir a GitHub, evitando gastar ciclos de CPU local en compilar instaladores de prueba ([Build-and-Release-Policy.md](./skills/Build-and-Release-Policy.md)).

---

## 6. Estado de Madurez y Hoja de Ruta (`v1.0` → `v1.2`)

| Versión / Etapa | Estado | Alcance principal |
| :--- | :--- | :--- |
| `v1.0.0-stage6` (Etapas 0–6) | `✅ Cerrada` | Cascarón Tauri, carpetas `.md` + YAML, CodeMirror 6, 3 paneles + filtros, Inspector/Tablero/Split/Versiones/Recortes, exportación en 7 formatos + citas `.bib`, ortografía `F7`, respaldos `.zip`, migrador NEO y retiro total de `neo/`. |
| `v1.1.0-alpha.1` (Etapa 7) | `✅ Cerrada` | Estabilización crítica: clic único en barra superior, exportación multiformato reparada, carga perezosa padre → hijo, respaldo opt-in en streaming y alcance real de subcarpetas (`42/66`). |
| `v1.1.0-alpha.2` (Etapa 8) | `✅ Cerrada` | **Estantería** orientada a la izquierda con redacción clara, inicio de sesión siempre limpio por privacidad y montaje paralelo multi-directorio con vista **Todas las hojas** unificada. |
| `v1.1.0-beta.1` (Etapa 9) | `✅ Cerrada` | Barra de menús en segunda franja, modal de **Preferencias (`Ctrl+,`)**, cobertura `100 %` `en`/`es` sin Spanglish ni jerga opaca, paleta `Ctrl+K`/`Ctrl+O` guiada y referencia rápida `F1`. |
| **`v1.1.0-rc.1` (Etapa 10)** | `✅ Actual` | **Tablero de tarjetas accionable:** bloqueo del menú nativo del navegador fuera de texto editable, menú contextual + botón `⋯` (11 acciones), barra integrada, secuenciación `Alt+Flechas`, renombrado `F2` y selección múltiple en lote (`Ctrl+clic` / `Shift+clic`). |
| `v1.1.0` (Etapa 11) | `⚪ Planificada` | Búsqueda y reemplazo global con Regex, fusión de documentos (*Merge*), plantillas `.clio/templates/` y bandera YAML `incluir_en_compilacion`. |
| `v1.2.0` (Etapa 12) | `⚪ Planificada` | Vista de esquema tabular (*Outliner*), Modo Poesía y múltiples pestañas/ventanas sincronizadas. |

Consulta el seguimiento detallado en [docs/roadmap-v1.1.md](./docs/roadmap-v1.1.md), el índice de especificaciones en [docs/specs/README.md](./docs/specs/README.md) y las guías en [docs/checkpoints/checkpoint-ui-1.md](./docs/checkpoints/checkpoint-ui-1.md).

---

## 7. Documentación y Gobernanza Relacionada

- [Clio.md](./Clio.md) — Arquitectura y visión del producto.
- [CHANGELOG.md](./CHANGELOG.md) — Historial completo de cambios por iteración.
- [docs/roadmap-v1.1.md](./docs/roadmap-v1.1.md) — Roadmap progresivo con bloques y checkpoints manuales.
- [docs/specs/README.md](./docs/specs/README.md) — Índice de especificaciones, planes técnicos y tareas por etapa.
- [docs/debt-register.md](./docs/debt-register.md) — Deuda técnica explícita, liquidadas (`DEBT-002`–`DEBT-009`, `DEBT-012`) y pendientes (`DEBT-001`, `DEBT-010`, `DEBT-011`).
- [AGENTS.md](./AGENTS.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [docs/constitution.md](./docs/constitution.md) — Reglas SDD y contribución.
- [skills/Build-and-Release-Policy.md](./skills/Build-and-Release-Policy.md) · [skills/Autonomous-Workspace-Execution.md](./skills/Autonomous-Workspace-Execution.md) — Políticas de compilación en GitHub y ejecución autónoma portable.
- [LICENSE](./LICENSE) · [THIRD-PARTY-LICENSES.md](./THIRD-PARTY-LICENSES.md) — Licencia MIT y atribuciones abiertas (semilla original [NEO](https://github.com/hughhowey/neo) de Hugh Howey).
