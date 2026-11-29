# Registro de Deuda Técnica Explícita — Proyecto Clio

> **Regla SDD (Fase 6.4 y Fase 8):** La deuda técnica jamás se esconde en comentarios huérfanos ni se pospone en silencio. Todo `TODO`, `FIXME`, atajo temporal, `[SUPOSICIÓN — verificar]` no resuelta o requisito en estado ⚠️ de Fase 7 debe registrarse aquí en la misma tarea o cierre de iteración.

---

## 1. Protocolo de Registro y Pago

- **Alta obligatoria:** Toda entrada requiere ID estable (`DEBT-{NNN}`), origen (tarea/iteración), causa, riesgo si no se paga, esfuerzo estimado (`S` / `M` / `L`), responsable e iteración objetivo de pago.
- **Auditoría en Fase 7:** El escaneo `check-todos` verifica que ningún `TODO`/`FIXME` en código fuente carezca de su `DEBT-NNN` asociado aquí.
- **Cierre:** Cuando se liquida una deuda, se marca como `PAGADA` indicando la iteración/PR de resolución (no se borra el historial).

---

## 2. Tabla de Deuda Activa

| ID | Origen (`T-NNN` / Iteración) | Descripción y causa | Riesgo | Esfuerzo | Responsable | Iteración objetivo | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DEBT-001` | Etapa 0 — Fase 1 (Decisión de alcance humano) | **Vistas verticales / móviles pospuestas (`ulysses_mobile_ui_principal`, tablet vertical y teléfono vertical):** Por decisión explícita de producto para optimizar foco y tiempos hoy, Clio se diseña y valida exclusivamente para **Desktop y Tablet Horizontal (`>= 1024px`)**. La adaptación vertical/móvil queda pendiente hasta que sea viable abordar una fase post-core. | Bajo en escritorio; en ventanas estrechas `< 1024px` se fijará un `min-width` de ventana nativa Tauri para evitar rupturas visuales. | `L` | Humano / Arquitecto | Post-Etapa 6 (Fase futura móvil/vertical) | `ABIERTA (DIFERIDA)` |
| `DEBT-002` | Etapa 0 — Fase 1 (Decisión de alcance humano) | **Conservación temporal de referencias opcionales de NEO (`screenplay.js`, `art.js`, `pocket/`):** Aunque quedan fuera del core inicial (94% Ulysses + 3% Scrivener), no se borran en el Lote 0 para preservar su lógica como referencia de opciones futuras hasta evaluar su inclusión o descarte definitivo al cierre del core. | Nulo en runtime (permanecen aislados en `neo/` sin importarse desde `clio/`). | `M` | Humano | Post-Etapa 6 | `ABIERTA (REFERENCIA)` |
