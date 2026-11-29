# Plan Técnico — Etapa {N}: {Título}

> **Regla anti-alucinación (Fase 4.3):** Toda afirmación técnica (ruta, tipo, comando, evento) debe llevar una ancla: `[repo: ruta:línea]`, `[spec: REQ-XXX]` o `[contrato: §X]`. Cualquier supuesto sin ancla debe marcarse `[SUPOSICIÓN — verificar]`. **Prohibido incluir código de implementación.**

---

## 0. Restricciones Globales

- Citar cada restricción con su fuente (`docs/constitution.md §X`, `stacks/tauri.md §X` o respuesta de Fase 3).

## 1. Contexto y Anclaje

- Referencias exactas a `docs/specs/etapa-{N}/spec.md` y hallazgos del *technical discovery* en el repositorio.

## 2. Arquitectura y Componentes

- Piezas reutilizadas (con ancla `[repo: ...]`), piezas extendidas y piezas nuevas (justificando por qué no existe equivalente).

## 3. Interfaces y Contratos

- Firmas exactas de comandos/eventos IPC nuevos o modificados (a sincronizar en `docs/contracts/ipc.md`), capabilities requeridas y variantes de `AppError` (a sincronizar en `docs/error-taxonomy.md`).

## 4. Modelo de Datos y Flujo de Estado

- Entidades, transiciones, persistencia atómica y propiedad de fuente de verdad (alineado con `docs/contracts/state.md`).

## 5. Estrategia de Pruebas (TDD — Evidencia RED)

- Para cada `REQ-*`: prueba nombrada, tipo (`unit` / `contract` / `integration` / `e2e`) y qué fallo exacto producirá en la fase **RED** antes de implementar.

## 6. Secuenciación, Dependencias y Retiro de `neo/`

- Grafo acíclico de construcción y lista del lote correspondiente en `docs/neo-retirement.md` que quedará habilitado al cerrar Fase 7.

## 7. Riesgos y Decisiones Abiertas

| Riesgo / Decisión | Impacto | Responsable humano | Fecha límite |
| :--- | :--- | :--- | :--- |
| — | — | — | — |

## 8. Matriz de Trazabilidad Obligatoria

| `REQ-*` | `AC-*` | Sección del Plan | Test RED previsto | Tarea `T-NNN` |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `AC-001` | §3 / §4 | `test_...` | `T-001` |

## 9. Checklist de Salida de Fase 4

- [ ] 100% de `REQ-*` mapeados en el plan y en la matriz de trazabilidad.
- [ ] 100% de rutas y APIs ancladas (`[repo]`, `[spec]` o `[contrato]`).
- [ ] Cero código de implementación en el plan.
- [ ] Decisiones abiertas con responsable y plazo.
