# Especificación — Etapa {N}: {Título}

> **Regla Fase 2–3:** Solo comportamiento observable, valor y requisitos en sintaxis **EARS**. **Prohibido** incluir nombres de clases, librerías, crates o estructura de carpetas.

---

## 1. Contexto, Valor y Exclusiones (Respuestas Fase 1)

- **Problema que resuelve:** …
- **Actores:** …
- **Exclusiones explícitas (fuera de alcance):** …

## 2. Historias de Usuario

- **HU-01:** Como [actor], quiero [capacidad], para [valor].

## 3. Requisitos Funcionales (Sintaxis EARS)

> Cada requisito debe producir **un único resultado `SHALL` testeable** y tener al menos un escenario verificable.

### `REQ-001` — {Nombre corto}
- **Requisito EARS:** WHEN {disparador} THEN el sistema SHALL {resultado único medible}.
- **Escenario principal:** Dado … cuando … entonces …
- **Caso límite / error:** IF {condición de error} THEN el sistema SHALL {respuesta observable}.
- **Criterio de aceptación (AC-001):** {criterio medible u observable}.

## 4. Casos Límite y Requisitos No Funcionales Observables

- Rendimiento observable: …
- Seguridad / integridad de datos observable: …

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

> **Gate Fase 3:** Esta sección debe quedar vacía antes de pasar a `plan.md`.

- *(vacío)*

## 6. Checklist de Salida de Fase 3

- [ ] Bloques A y B de Fase 1 respondidos explícitamente por el humano.
- [ ] Todos los `REQ-*` usan EARS válido con un único `SHALL` testeable.
- [ ] Cero detalles de implementación en este documento.
- [ ] Cero marcadores `[NEEDS CLARIFICATION]`.
- [ ] Cada `REQ-*` tiene al menos un escenario y un criterio de aceptación medible.
- [ ] Sonda de *grounding* sobre el repositorio ejecutada e incorporada.
