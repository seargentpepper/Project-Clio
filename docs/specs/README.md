# Especificaciones por Etapa (`docs/specs/`)

Este directorio aloja los artefactos SDD (Fases 2 a 5) de cada etapa definida en [Clio.md](../../Clio.md).

## Convención de carpetas

Cada etapa o incremento crea su propia carpeta:

- `docs/specs/etapa-0/` → `spec.md`, `plan.md`, `tasks.md`
- `docs/specs/etapa-1/` → `spec.md`, `plan.md`, `tasks.md`
- … hasta `docs/specs/etapa-6/`

## Regla de creación

1. Nunca crear `spec.md` sin respuestas explícitas del humano a los **Bloques A y B** de la Fase 1.
2. Usar las plantillas en [docs/templates/](../templates/) para asegurar cumplimiento de EARS, anclas (`[repo]`, `[spec]`, `[contrato]`), matriz de trazabilidad y verificación independiente.
3. Un `spec.md` con cualquier marcador `[NEEDS CLARIFICATION]` bloquea el paso a `plan.md`.

## Índice de Etapas

| Etapa | Carpeta | `spec.md` (Fase 2–3) | `plan.md` (Fase 4) | `tasks.md` (Fase 5) | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Etapa 0 — Cascarón Interactivo + Preferencias + Idiomas | `etapa-0/` | [spec.md](etapa-0/spec.md) ✅ | [plan.md](etapa-0/plan.md) ✅ | [tasks.md](etapa-0/tasks.md) ✅ | ✅ Completada ([iteration-0.md](../reports/iteration-0.md)) |
| Etapa 1 — Carpetas Reales Markdown/YAML + Vigilancia + Índice | `etapa-1/` | [spec.md](etapa-1/spec.md) ✅ | [plan.md](etapa-1/plan.md) ✅ | [tasks.md](etapa-1/tasks.md) ✅ | ✅ Completada ([iteration-1.md](../reports/iteration-1.md)) |
| Etapa 2 — Lienzo Híbrido `CodeMirror 6` | `etapa-2/` | [spec.md](etapa-2/spec.md) ✅ | [plan.md](etapa-2/plan.md) ✅ | [tasks.md](etapa-2/tasks.md) ✅ | ✅ Completada ([iteration-2.md](../reports/iteration-2.md)) |
| Etapa 3 — Tres Paneles Ulysses + Filtros + *Glue* | `etapa-3/` | [spec.md](etapa-3/spec.md) ✅ | [plan.md](etapa-3/plan.md) ✅ | [tasks.md](etapa-3/tasks.md) ✅ | ✅ Completada ([iteration-3.md](../reports/iteration-3.md)) |
| Etapa 4 — Inspector + *Corkboard* + *Split View* + *Snapshots* | `etapa-4/` | [spec.md](etapa-4/spec.md) ✅ | [plan.md](etapa-4/plan.md) ✅ | [tasks.md](etapa-4/tasks.md) ✅ | ✅ Completada ([iteration-4.md](../reports/iteration-4.md)) |
| Etapa 5 — Motor Editorial + Quick Export Popover | `etapa-5/` | [spec.md](etapa-5/spec.md) ✅ | [plan.md](etapa-5/plan.md) ✅ | [tasks.md](etapa-5/tasks.md) ✅ | ✅ Completada ([iteration-5.md](../reports/iteration-5.md)) |
| Etapa 6 — Ortografía + Respaldos + Migrador NEO + Cierre | `etapa-6/` | [spec.md](etapa-6/spec.md) ✅ | [plan.md](etapa-6/plan.md) ✅ | [tasks.md](etapa-6/tasks.md) ✅ | ✅ Completada ([iteration-6.md](../reports/iteration-6.md)) |
