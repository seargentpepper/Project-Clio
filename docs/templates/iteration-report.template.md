# Informe de Validación — Iteración {N} (Etapa {M})

- **Fecha:** YYYY-MM-DD
- **Spec auditada:** `docs/specs/etapa-{M}/spec.md`
- **Plan auditado:** `docs/specs/etapa-{M}/plan.md`

---

## 1. Auditoría Requisito por Requisito (Fase 7.1)

| REQ | Criterio de aceptación | Test / Evidencia | Estado (`✅`/`⚠️`/`❌`) | Observaciones / `DEBT-NNN` |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | … | `test_...` | ✅ | — |

## 2. Suite Técnica Completa (Fase 7.2)

- [ ] `cargo test --workspace` en verde
- [ ] `cargo clippy --workspace --all-targets -- -D warnings` en verde
- [ ] `cargo fmt --check` en verde
- [ ] `cargo audit` sin vulnerabilidades críticas/altas sin justificar
- [ ] Tests de frontend (`vitest`) y `typecheck` en verde
- [ ] Test E2E del flujo principal en verde
- [ ] `npm audit` sin críticas sin justificar
- [ ] Build de producción verificado

## 3. Auditorías Transversales Tauri (Fase 7.3)

| Auditoría | Resultado | Evidencia / Comando |
| :--- | :--- | :--- |
| Contratos IPC (`docs/contracts/ipc.md`) | — | — |
| Capabilities (`src-tauri/capabilities/*.json`) | — | — |
| Paridad de tipos Rust ↔ TS | — | — |
| Registro `unsafe` (`docs/unsafe-register.md`) | — | — |
| Bloqueos en comandos `async` | — | — |
| Errores serializables (`AppError`) | — | — |
| Deuda / `TODO` (`docs/debt-register.md`) | — | — |

## 4. Gate de Cierre y Retiro de `neo/` (Fase 7.4 + Fase 8)

- [ ] Tabla de auditoría sin ningún ❌.
- [ ] Todos los ⚠️ registrados en `docs/debt-register.md`.
- [ ] Suite técnica y auditorías transversales aprobadas.
- [ ] Lote `{M}` de `docs/neo-retirement.md` ejecutado, verificado y reflejado en `CHANGELOG.md`.
