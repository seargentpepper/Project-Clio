# Registro de Código `unsafe` — Proyecto Clio

> **Regla SDD (`stacks/tauri.md §4`):** El uso de `unsafe { ... }` en Rust está **prohibido por defecto**. Toda excepción requiere confirmación previa del humano (Punto Quirúrgico #2), entrada en este registro, comentario `// SAFETY: ...` en el código y un test automatizado dedicado.

---

## 1. Condiciones Obligatorias para Admitir una Entrada

1. Se evaluó y descartó explícitamente una alternativa 100% segura en Rust (incluyendo `spawn_blocking`, crates seguros o refactor de tipos).
2. El humano aprobó la excepción antes de implementarla.
3. El bloque cuenta con `// SAFETY: <invariante verificable>` inmediatamente encima.
4. Existe al menos un test automatizado que ejercite tanto el caso normal como las condiciones límite de la invariante.

---

## 2. Registro Activo

> **Estado actual:** 0 bloques `unsafe` registrados (Fase 0). La auditoría `check-unsafe` de Fase 7 debe confirmar coincidencia exacta 1:1 entre este registro y las apariciones en `src-tauri/`.

| ID | Archivo y línea | Justificación (por qué no es evitable) | Invariante (`// SAFETY`) | Test que lo cubre | Autor | Fecha |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| *(vacío — política de cero `unsafe`)* | — | — | — | — | — | — |
