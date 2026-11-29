# Desglose de Tareas — Etapa {N}: {Título}

> **Regla de granularidad (Fase 5.2):** Una tarea = una unidad de verificación independiente (máximo 3 aserciones verificables). Prohibido parafrasear criterios de aceptación: citarlos textualmente desde `spec.md`.

---

## T-001 — {Nombre corto de la tarea}
- **Requirement anchors:** `REQ-001`
- **Slice type:** `vertical` | `horizontal` — *Justificación:* …
- **Independently verifiable:** `sí` — *Mecanismo:* comando/test exacto (`cargo test ...` / `vitest ...`).
- **Dependencies:** Ninguna *(o lista de `T-NNN` por orden de construcción)*.
- **Acceptance criteria (textual de `spec.md`):**
  > "{Cita textual exacta del AC en spec.md}"
- **Files affected:**
  - `ruta/exacta/archivo` (`[repo]` o `[contrato: §X]`)
- **Notas Tauri/Rust (`stacks/tauri.md`):**
  - ¿Toca IPC? `sí/no` · ¿Requiere `spawn_blocking`? `sí/no (motivo)` · ¿Actualiza capability? `sí/no`

---

## Checklist de Salida de Fase 5 (Gate previo a Fase 6)

- [ ] Cada `REQ-*` de `spec.md` está cubierto al menos por una tarea.
- [ ] Ninguna tarea carece de `Requirement anchors`.
- [ ] Cada tarea es independientemente verificable y tiene mecanismo nombrado.
- [ ] Grafo de dependencias acíclico.
- [ ] Todas las rutas de `Files affected` están ancladas en `[repo]` o `[contrato]`.
- [ ] Criterios de aceptación citados textualmente sin paráfrasis.
