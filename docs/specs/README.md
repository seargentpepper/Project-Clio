# Especificaciones por Etapa (`docs/specs/`)

Este directorio aloja los artefactos SDD (Fases 2 a 5) de cada etapa definida en [Clio.md](../../Clio.md) y en el [Roadmap v1.1 / v1.2](../roadmap-v1.1.md).

## Documentos de referencia para nuevas iteraciones
- Auditoría de brechas (`v1.0.0` vs. código): [audit-v1.0-gaps.md](../contracts/audit-v1.0-gaps.md)
- Roadmap progresivo con Checkpoints UI: [roadmap-v1.1.md](../roadmap-v1.1.md)
- Registro de deudas técnicas: [debt-register.md](../debt-register.md)

## Convención de carpetas

Cada etapa o incremento crea su propia carpeta:

- `docs/specs/etapa-0/` → `spec.md`, `plan.md`, `tasks.md`
- `docs/specs/etapa-1/` → `spec.md`, `plan.md`, `tasks.md`
- … hasta `docs/specs/etapa-6/` (núcleo `v1.0.0`) y `docs/specs/etapa-7/`+ (`v1.1` / `v1.2`)

## Regla de creación

1. Nunca crear `spec.md` sin respuestas explícitas del humano a los **Bloques A y B** de la Fase 1 (o aprobar explícitamente el borrador con sus `[NEEDS CLARIFICATION]` cerrados).
2. Usar las plantillas en [docs/templates/](../templates/) para asegurar cumplimiento de EARS, anclas (`[repo]`, `[spec]`, `[contrato]`), matriz de trazabilidad y verificación independiente.
3. Un `spec.md` con cualquier marcador `[NEEDS CLARIFICATION]` bloquea el paso a `plan.md`.

## Índice de Etapas

| Etapa | Carpeta | `spec.md` (Fase 2–3) | `plan.md` (Fase 4) | `tasks.md` (Fase 5) | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Etapa 0 — Cascarón Interactivo + Preferencias + Idiomas | `etapa-0/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-0.md](../reports/iteration-0.md)) |
| Etapa 1 — Carpetas Reales Markdown/YAML + Vigilancia + Índice | `etapa-1/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-1.md](../reports/iteration-1.md)) |
| Etapa 2 — Lienzo Híbrido `CodeMirror 6` | `etapa-2/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-2.md](../reports/iteration-2.md)) |
| Etapa 3 — Tres Paneles Ulysses + Filtros + *Glue* | `etapa-3/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-3.md](../reports/iteration-3.md)) |
| Etapa 4 — Inspector + *Corkboard* + *Split View* + *Snapshots* | `etapa-4/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-4.md](../reports/iteration-4.md)) |
| Etapa 5 — Motor Editorial + Quick Export Popover | `etapa-5/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-5.md](../reports/iteration-5.md)) |
| Etapa 6 — Ortografía + Respaldos + Migrador NEO + Cierre | `etapa-6/` | `spec.md` *(archivado)* | `plan.md` *(archivado)* | `tasks.md` *(archivado)* | ✅ Completada ([iteration-6.md](../reports/iteration-6.md)) |
| Etapa 7 — Estabilización Crítica (Barra Superior, Exportación, RAM, Subcarpetas) | `etapa-7/` | [spec.md](etapa-7/spec.md) ✅ | [plan.md](etapa-7/plan.md) ✅ | [tasks.md](etapa-7/tasks.md) ✅ | ✅ Completada ([iteration-7.md](../reports/iteration-7.md)) |
| Etapa 8 — Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal | `etapa-8/` | [spec.md](etapa-8/spec.md) ✅ | [plan.md](etapa-8/plan.md) ✅ | [tasks.md](etapa-8/tasks.md) ✅ | ✅ Completada ([iteration-8.md](../reports/iteration-8.md)) |
| Etapa 9 — Barra de Menús, Preferencias (`Ctrl+,`), Cero Spanglish y `Ctrl+K` Guiado | `etapa-9/` | [spec.md](etapa-9/spec.md) ✅ | [plan.md](etapa-9/plan.md) ✅ | [tasks.md](etapa-9/tasks.md) ✅ | ✅ Completada ([iteration-9.md](../reports/iteration-9.md)) |
| Etapa 10 — Tablero de Tarjetas Accionable, Menú Contextual, Secuenciación y Lote | `etapa-10/` | [spec.md](etapa-10/spec.md) ✅ | [plan.md](etapa-10/plan.md) ✅ | [tasks.md](etapa-10/tasks.md) ✅ | ✅ Completada ([iteration-10.md](../reports/iteration-10.md)) |
| Etapa 11 — Búsqueda/Reemplazo Global, Fusión, Plantillas e `incluir_en_compilacion` | `etapa-11/` | *(por redactar)* | — | — | ⚪ Planificada en [Roadmap v1.1](../roadmap-v1.1.md) |
| Etapa 12 — Vista Esquema (*Outliner*), Modo Poesía y Múltiples Pestañas/Ventanas | `etapa-12/` | *(por redactar)* | — | — | ⚪ Planificada en [Roadmap v1.1](../roadmap-v1.1.md) |
