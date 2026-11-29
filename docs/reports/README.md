# Informes de Auditoría por Iteración (`docs/reports/`)

Cada iteración que cierra la **Fase 7** del flujo SDD genera obligatoriamente un informe verificable `docs/reports/iteration-{N}.md` basado en [docs/templates/iteration-report.template.md](../templates/iteration-report.template.md).

## Reglas de Cierre
- Un solo requisito `REQ-*` en estado ❌ bloquea el cierre de la iteración.
- Todo requisito en estado ⚠️ requiere entrada formal en [docs/debt-register.md](../debt-register.md) con responsable e iteración objetivo.
- Al aprobarse el informe, se ejecuta la **Fase 8** (cierre, `CHANGELOG.md` y borrado del lote correspondiente en [docs/neo-retirement.md](../neo-retirement.md)).

## Índice de Informes

| Iteración | Etapa asociada | Informe | Estado Gate Fase 7 | Lote `neo/` retirado |
| :--- | :--- | :--- | :--- | :--- |
| Iteración 0 | Etapa 0 — Cascarón Interactivo + Preferencias + Idiomas | [iteration-0.md](iteration-0.md) | ✅ Aprobado (`13/13 REQ`) | Lote 0 (`ELIMINADO`) |
| Iteración 1 | Etapa 1 — Carpetas Reales Markdown/YAML + Vigilancia + Índice | [iteration-1.md](iteration-1.md) | ✅ Aprobado (`12/12 REQ`) | Lote 1 (`ELIMINADO`) |
