# AGENTS.md — Proyecto Clio

> **Estado del proyecto:** Preparación SDD (Fase 0 completada). Aún **no existe código fuente de Clio**; la carpeta `neo/` sirve únicamente como semilla conceptual, referencia técnica temporal y fuente de activos reutilizables (fuentes, idiomas, diccionarios y licencias).

---

## 1. Resumen del proyecto

**Clio** es un estudio de escritura local, gratuito, de código abierto y multiplataforma (Windows, macOS y Linux) que combina:
- **94% Ulysses:** 3 paneles colapsables (Biblioteca → Lista de Hojas → Editor) + Inspector derecho, editor híbrido estilo *Markdown XL*, unión continua de hojas (*Glue*), filtros inteligentes y exportación desacoplada por hojas de estilo.
- **3% Scrivener:** Tablero de Corcho (*Corkboard*), Editor Dividido (*Split View*) e instantáneas locales (*Snapshots*).
- **3% Esencia NEO:** Escritura sin interrupciones, microtipografía cuidada y la garantía de que **ninguna palabra escrita se pierde jamás** (*Darlings*, escrituras atómicas y resolución no destructiva de conflictos).

Documentos rectores del repositorio:
- Visión ejecutiva y hoja de ruta por etapas (0 a 6): [Clio.md](Clio.md)
- Metodología obligatoria de desarrollo: [Spec-Driven Development (SDD).md](Spec-Driven Development (SDD).md)
- Principios innegociables: [docs/constitution.md](docs/constitution.md)
- Reglas específicas del stack Tauri + Rust: [stacks/tauri.md](stacks/tauri.md)
- Plan de eliminación progresiva de `neo/`: [docs/neo-retirement.md](docs/neo-retirement.md)

---

## 2. Metodología obligatoria (SDD — Fases 0 a 8)

**Regla suprema:** Ninguna línea de código se escribe, modifica ni borra hasta completar y aprobar las fases previas del ciclo SDD. El *vibe coding* está prohibido.

1. **Fase 0 — Contexto raíz:** Verificar vigencia de `AGENTS.md`, `docs/constitution.md`, `stacks/tauri.md` y los registros en `docs/`.
2. **Fase 1 — Preguntas de refinamiento:** Formular Bloques A–D antes de redactar cualquier `spec.md`. Bloqueo duro si faltan respuestas a Bloques A y B.
3. **Fase 2 — Especificación (`docs/specs/etapa-{N}/spec.md`):** Requisitos funcionales en sintaxis **EARS**, sin detalles de implementación.
4. **Fase 3 — Clarificación adversarial con *grounding*:** Sonda de solo lectura en el repositorio, preguntas con opción por defecto y cero marcadores `[NEEDS CLARIFICATION]`.
5. **Fase 4 — Plan técnico (`docs/specs/etapa-{N}/plan.md`):** Contratos explícitos con anclas `[repo]`, `[spec]` o `[contrato]` y matriz de trazabilidad obligatoria.
6. **Fase 5 — Desglose de tareas (`docs/specs/etapa-{N}/tasks.md`):** Unidades verificables en aislamiento con `Requirement anchors`, `Files affected` y criterios textuales.
7. **Fase 6 — Implementación TDD (`RED → GREEN → REFACTOR`):** Evidencia de fallo RED antes de escribir producción; cumplir `stacks/tauri.md` en cada tarea.
8. **Fase 7 — Validación y auditorías transversales:** Informe en `docs/reports/iteration-{N}.md`, suite completa en verde y auditorías IPC/capabilities/unsafe/async.
9. **Fase 8 — Cierre, deuda y depuración de `neo/`:** Registrar deuda en `docs/debt-register.md`, actualizar `CHANGELOG.md` y ejecutar el retiro autorizado de archivos de `neo/` según `docs/neo-retirement.md`.

### Regla adicional del proyecto: Eliminación progresiva de `neo/`
- `neo/` **no se edita** para implementar Clio; es código legado en proceso de retiro escalonado.
- Solo se eliminan archivos o carpetas de `neo/` cuando su reemplazo en Clio haya cerrado el **Gate de Fase 7** de la etapa correspondiente en [docs/neo-retirement.md](docs/neo-retirement.md), o cuando estén marcados como descarte seguro en Etapa 0 tras validar los activos reutilizables.
- Toda eliminación de `neo/` se registra en `docs/neo-retirement.md` y en `CHANGELOG.md`.

---

## 3. Registros y contratos de lectura obligatoria

Antes de planificar o implementar cualquier tarea, el agente debe consultar y mantener al día:

| Archivo | Propósito |
| :--- | :--- |
| [docs/constitution.md](docs/constitution.md) | Principios innegociables de producto, persistencia, arquitectura y calidad |
| [stacks/tauri.md](stacks/tauri.md) | Directivas de Tauri v2, Rust, IPC, capabilities, `unsafe` y cliente frontend |
| [docs/contracts/ipc.md](docs/contracts/ipc.md) | Fuente única de verdad de comandos y eventos IPC (activos vs planificados) |
| [docs/contracts/state.md](docs/contracts/state.md) | Propiedad y fuente de verdad del estado entre Disco, Rust y Frontend |
| [docs/error-taxonomy.md](docs/error-taxonomy.md) | Taxonomía única de `AppError` serializable |
| [docs/unsafe-register.md](docs/unsafe-register.md) | Registro auditable de cualquier bloque `unsafe` en Rust |
| [docs/debt-register.md](docs/debt-register.md) | Deuda técnica explícita con causa, riesgo e iteración objetivo |
| [docs/neo-retirement.md](docs/neo-retirement.md) | Inventario y gates de borrado progresivo del código fuente de `neo/` |

---

## 4. Stack objetivo y comandos previstos

> **Nota:** Estos comandos entrarán en vigor a partir de la **Etapa 0** (cuando se inicialice la carpeta `clio/` con `clio/src-tauri/` y `clio/src/`). Hoy el repositorio solo contiene documentación SDD, los prototipos conceptuales en `stitch_ui_clone_app/` y la referencia `neo/`.

- **Enfoque de plataforma y viewport:** **Windows-First** con compatibilidad cruzada para Linux y macOS; interfaz exclusivamente **Desktop / Tablet Horizontal (`>= 1024px`)** (vistas verticales/móviles diferidas en `docs/debt-register.md`).
- **Backend objetivo (`clio/src-tauri/`):** Tauri v2 + Rust, `tauri-specta` + `specta` (autogeneración de tipos TS), `tokio`, `serde`, `notify`, `pulldown-cmark`, `serde_yml`, `dashmap`, `rusqlite`, `typst`, `hayagriva`, `epub-builder`, `spellbook`.
- **Frontend objetivo (`clio/src/`):** Vite + TypeScript + **React 19** + Tailwind CSS v4 (tokens propios anti-slop según `UI-Skills.md`) + primitivas accesibles (`shadcn/ui` customizado / Radix / Base UI) + `sonner` + `cmdk` + `lucide-react` + CodeMirror 6 (`@codemirror/*`, `@lezer/markdown`).
- **Comandos de verificación previstos (Fase 7):**
  - Backend Rust: `cargo test --manifest-path clio/src-tauri/Cargo.toml`, `cargo clippy --workspace --all-targets -- -D warnings`, `cargo fmt --check`, `cargo audit`.
    - **Regla estricta de pruebas Rust:** Para ejecutar pruebas de Rust (en cualquier fase, incluyendo TDD), usa **SIEMPRE** el comando exacto `cargo test --manifest-path clio/src-tauri/Cargo.toml`. Nunca agregues `--lib`, `--workspace` ni filtros por nombre de test.
  - Frontend Web: `npm test` (Vitest), `npm run typecheck`, `npm run lint`, `npm audit`.
  - Integración / E2E: Playwright + `tauri-driver` y scripts de auditoría transversal (`check-ipc`, `check-capabilities`, `check-unsafe`, `check-async-blocking`, `check-todos`).

---

## 5. Convenciones y límites operativos

- **Prohibido tocar `neo/` como base de desarrollo:** Nunca mezclar código nuevo de Clio dentro de `neo/`.
- **Prohibido alterar el comando de pruebas Rust:** Ejecutar pruebas de Rust **siempre** con `cargo test --manifest-path clio/src-tauri/Cargo.toml` (sin `--lib`, `--workspace` ni filtros por nombre de test).
- **Prohibido `unwrap()`, `expect()` o `panic!()` en comandos IPC de Rust.**
- **Prohibido llamar `invoke()` fuera del cliente tipado `src/ipc/` (o `src/bridge/`).**
- **Prohibido omitir el registro de deuda:** Cualquier `TODO`, `FIXME` o suposición `[SUPOSICIÓN — verificar]` debe registrarse en `docs/debt-register.md`.
- **Preguntas al usuario restringidas a los 5 puntos quirúrgicos** definidos en `Spec-Driven Development (SDD).md` (salvo Fase 1 y Fase 3).
