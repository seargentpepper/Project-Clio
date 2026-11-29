# Directivas de Stack — Tauri v2 + Rust + React 19 + CodeMirror 6

Este documento codifica las reglas técnicas obligatorias para la **Fase 6 (Implementación)** y la **Fase 7 (Auditorías transversales)** en Proyecto Clio (`clio/src-tauri/` y `clio/src/`). Tiene precedencia sobre reglas genéricas.

---

## 1. Frontera IPC (Rust ↔ WebView)

- **Contrato previo obligatorio:** Ningún comando `#[tauri::command]` o evento (`emit`) se implementa o modifica sin actualizar antes su firma exacta, tipos de entrada/salida, error y capability en [docs/contracts/ipc.md](../docs/contracts/ipc.md).
- **Cero pánicos en comandos:** Queda estrictamente prohibido usar `unwrap()`, `expect()` o `panic!()` dentro de cualquier comando IPC o servicio invocado por IPC. Todos los comandos deben devolver `Result<T, AppError>`.
- **Taxonomía única de errores:** `AppError` reside en un único módulo del backend, implementa `Serialize + specta::Type + Send + Sync` y todas sus variantes deben estar documentadas en [docs/error-taxonomy.md](../docs/error-taxonomy.md). Prohibido devolver `Result<T, String>`.
- **Autogeneración obligatoria con `tauri-specta`:**
  - El proyecto utiliza `tauri-specta` + `specta` para generar automáticamente los bindings TypeScript desde Rust.
  - Los tipos TypeScript se regeneran dentro de la **misma tarea** en que se crea o modifica un comando/evento, verificando `git diff --exit-code` en Fase 7.
- **Eventos tipados:** Todo evento emitido desde Rust se declara en `docs/contracts/ipc.md` y se escucha en frontend mediante constantes tipadas; prohibido usar strings literales sueltos en componentes.

---

## 2. Concurrencia, I/O y Async en Rust

- **No bloquear el runtime `tokio`:** Todo comando `async` que realice I/O de disco no asíncrono, compresión `.zip`, parsing pesado, indexación SQLite, compilación `Typst`, ejecución de `Pandoc` o revisión `spellbook` debe delegarse explícitamente a `tokio::task::spawn_blocking`. Cada tarea en `tasks.md` debe justificar por qué una operación es bloqueante.
- **Prohibido `block_on` dentro de comandos `async`** y prohibido `std::thread::sleep` en hilos del runtime.
- **Estado compartido seguro:** Usar `tauri::State<'_, T>` respaldado por `DashMap`, `Arc<RwLock<T>>` o `Arc<Mutex<T>>` explícitos. Prohibido `static mut` y prohibido `unsafe` para evadir el *borrow checker*.
- **Persistencia atómica y cloud-safe:** Toda escritura de archivos de usuario (`.md`, `.order.json`, metadatos) debe pasar por escritura a archivo temporal en el mismo volumen + `sync_all()` + renombrado atómico + registro en *Write Fingerprints* para evitar bucles con `notify`.
- **Protección contra placeholders en la nube:** Nunca ejecutar lecturas bloqueantes masivas sobre bibliotecas completas al arrancar; respetar detección preventiva de archivos remotos (iCloud/OneDrive).

---

## 3. Permisos y Capabilities (Tauri v2)

- **Principio de mínimo privilegio:** Toda capability en `src-tauri/capabilities/*.json` concede únicamente los permisos estrictamente necesarios para la etapa en curso.
- **Alta simultánea:** Cualquier comando nuevo añadido a `generate_handler!` debe declararse en su capability correspondiente dentro de la **misma tarea**.
- **Gate humano para nuevos plugins/capabilities:** Introducir un plugin Tauri nuevo o ampliar permisos de sistema (`fs`, `dialog`, `shell` / sidecar Pandoc) requiere confirmación explícita del humano (Punto Quirúrgico #4 del SDD).

---

## 4. Política sobre Código `unsafe`

El uso de `unsafe { ... }` está prohibido por defecto. Solo se admite excepcionalmente si se cumplen simultáneamente las **cuatro condiciones**:
1. Confirmación explícita del humano (Punto Quirúrgico #2 del SDD) tras descartar alternativas seguras.
2. Registro previo en [docs/unsafe-register.md](../docs/unsafe-register.md) con ubicación, invariante y autor.
3. Comentario `// SAFETY: ...` inmediatamente encima del bloque explicando la invariante exacta.
4. Test automatizado dedicado que ejercite el bloque.

---

## 5. Frontera Frontend (`clio/src/` — Vite + TypeScript + React 19 + CodeMirror 6)

- **Cliente IPC único + `tauri-specta`:** Toda llamada a comandos y eventos vive exclusivamente dentro del módulo puente tipado (`clio/src/bridge/` o `clio/src/ipc/`) consumiendo los tipos autogenerados por `tauri-specta`. Ningún componente de `React` ni extensión de `CodeMirror 6` puede importar `@tauri-apps/api/core` directamente.
- **Sin llamadas síncronas de arranque:** Todo el estado inicial llega vía el contrato asíncrono `app_bootstrap` antes del montaje principal.
- **Frontera React 19 vs CodeMirror 6 y Reglas `UI-Skills.md`:**
  - `React 19` + Tailwind CSS v4 (con tokens propios) + primitivas accesibles (`shadcn/ui` customizado / Radix / Base UI), `sonner` y `cmdk` gestionan la barra unificada de 44 px (controles de ventana a la derecha en Windows/Linux, semáforo exclusivo en macOS) y los paneles declarativos (`LibrarySidebar`, `SheetListPane`, `CorkboardView`, `InspectorDrawer`, `ExportPopover`).
  - **Alcance exclusivo Desktop / Horizontal (`>= 1024px`):** Sin layouts de teléfono ni tablet vertical (`DEBT-001`). Contadores numéricos con `tabular-nums` sin animaciones de odómetro innecesarias.
  - `CodeMirror 6` se monta imperativamente como isla controlada (`useRef`); jamás se destruye ni recrea la instancia de edición ante re-renders de React o cambios de metadatos en el Inspector.
  - Todas las marcas visuales efímeras (Markdown XL, modo enfoque, búsqueda, errores ortográficos bajo demanda) viven en `DecorationSet` y jamás alteran el texto Markdown guardado.
- **Política sobre mocks:** No se permite que ningún mock del backend sobreviva al cierre de Fase 7; todo flujo principal debe verificarse contra el backend real de Rust.

---

## 6. Checklist de Auditorías Transversales (Fase 7)

Antes de cerrar cualquier iteración, deben pasar **todas** las verificaciones:

| Auditoría | Regla verificada |
| :--- | :--- |
| **Contratos IPC** | 100% de comandos/eventos del código declarados en `docs/contracts/ipc.md`; ninguno huérfano |
| **Capabilities** | 100% de comandos en `generate_handler!` autorizados en `src-tauri/capabilities/*.json` |
| **Paridad de tipos** | Tipos TS regenerados sin diff o tests de contrato JSON↔TS en verde |
| **Unsafe** | 100% de ocurrencias de `unsafe` registradas en `docs/unsafe-register.md` |
| **Bloqueos async** | Cero llamadas bloqueantes (`block_on`, `std::fs::`, `std::thread::sleep`) directas en comandos `async` |
| **Errores serializables** | 100% de comandos retornando `Result<_, AppError>` sin `unwrap`/`expect`/`panic!` |
| **Deuda registrada** | Todo `TODO`/`FIXME` nuevo cuenta con fila activa en `docs/debt-register.md` |
| **Calidad Rust y Web** | `cargo test --workspace`, `cargo clippy -- -D warnings`, `cargo fmt --check`, `cargo audit`, tests frontend, E2E y build de producción |
| **Retiro de `neo/`** | Verificación de elegibilidad y actualización de [docs/neo-retirement.md](../docs/neo-retirement.md) |
