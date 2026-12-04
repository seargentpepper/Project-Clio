# AGENTS.md — Proyecto Clio

> **Estado del proyecto:** Núcleo completado (`v1.0.0-stage6`, Etapas 0 a 6 cerradas). La aplicación reside directamente en la raíz del repositorio (`src-tauri/` y `src/`); la carpeta legada `neo/` fue retirada por completo al cerrar la Etapa 6.

---

## 1. Resumen del proyecto

**Clio** es un estudio de escritura local, gratuito, de código abierto y multiplataforma (Windows, macOS y Linux) construido sobre Tauri v2 + Rust y React 19 + CodeMirror 6, tomando a **NEO** como semilla conceptual, estética y de protección absoluta contra pérdida de datos.

Documentos rectores del repositorio:
- Arquitectura y visión actual del producto: [Clio.md](Clio.md)
- Metodología obligatoria de desarrollo: [skills/Spec-Driven Development (SDD).md](skills/Spec-Driven%20Development%20(SDD).md)
- Política obligatoria de compilación (solo GitHub): [skills/Build-and-Release-Policy.md](skills/Build-and-Release-Policy.md)
- Política de ejecución autónoma en workspace: [skills/Autonomous-Workspace-Execution.md](skills/Autonomous-Workspace-Execution.md)
- Principios innegociables: [docs/constitution.md](docs/constitution.md)
- Reglas específicas del stack Tauri + Rust: [stacks/tauri.md](stacks/tauri.md)
- Registro histórico del retiro de `neo/`: [docs/neo-retirement.md](docs/neo-retirement.md)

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

## 4. Stack activo y comandos de verificación

- **Enfoque de plataforma y viewport:** **Windows-First** con compatibilidad cruzada para Linux y macOS; interfaz exclusivamente **Desktop / Tablet Horizontal (`>= 1024px`)** (vistas verticales/móviles diferidas en `docs/debt-register.md`).
- **Backend (`src-tauri/`):** Tauri v2 + Rust, `tauri-specta` + `specta` (autogeneración de tipos TS), `tokio`, `serde`, `notify`, `pulldown-cmark`, `serde_yml`, `dashmap`, `zip`, `spellbook`, `quick-xml`, `similar`, `trash`.
- **Frontend (`src/`):** Vite + TypeScript + **React 19** + Tailwind CSS v4 (tokens propios anti-slop según `skills/UI-Skills.md`) + primitivas accesibles (Radix UI) + `sonner` + `cmdk` + `lucide-react` + CodeMirror 6 (`@codemirror/*`, `@lezer/markdown`).
- **Comandos de verificación (Fase 7):**
  - Backend Rust: `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo fmt --manifest-path src-tauri/Cargo.toml --check`.
    - **Regla estricta de pruebas Rust:** Para ejecutar pruebas de Rust (en cualquier fase, incluyendo TDD), usa **SIEMPRE** el comando exacto `cargo test --manifest-path src-tauri/Cargo.toml`. Nunca agregues `--lib`, `--workspace` ni filtros por nombre de test.
  - Frontend Web: `npm test` (Vitest), `npm run typecheck`, `npm run build`.
  - Integración / E2E: Playwright (`npm run test:e2e`) y auditorías transversales (`check-ipc`, `check-capabilities`, `check-unsafe`, `check-async-blocking`, `check-todos`).

---

## 5. Convenciones y límites operativos

- **Prohibido compilar la aplicación final o instaladores localmente (`skills/Build-and-Release-Policy.md`):** Nunca ejecutar `npm run tauri build`, `tauri build`, `cargo build --release` ni generar `.exe`/`.msi`/`.dmg`/`.AppImage` para testing en esta o cualquier máquina local; todas las compilaciones finales las ejecuta manualmente el autor en **GitHub**.
- **Prohibido alterar el comando de pruebas Rust:** Ejecutar pruebas de Rust **siempre** con `cargo test --manifest-path src-tauri/Cargo.toml` (sin `--lib`, `--workspace` ni filtros por nombre de test).
- **Prohibido `unwrap()`, `expect()` o `panic!()` en comandos IPC de Rust.**
- **Prohibido llamar `invoke()` fuera del cliente tipado `src/ipc/` (o `src/bridge/`).**
- **Prohibido omitir el registro de deuda:** Cualquier `TODO`, `FIXME` o suposición `[SUPOSICIÓN — verificar]` debe registrarse en `docs/debt-register.md`.
- **Preguntas al usuario restringidas a los 5 puntos quirúrgicos** definidos en `skills/Spec-Driven Development (SDD).md` (salvo Fase 1 y Fase 3).
