# Plan Técnico — Etapa 10: Tablero de Tarjetas Accionable, Menú Contextual y Secuenciación sin Arrastre

> **Estado:** ✅ Completada (Iteración 10 — Implementada y verificada en [iteration-10.md](../../reports/iteration-10.md)).
> **Regla anti-alucinación (Fase 4.3):** Toda ruta, símbolo y tipo lleva ancla `[repo: ...]`, `[spec: ...]` o `[contrato: ...]`. **Cero código de implementación** en este documento.

---

## 0. Restricciones Globales

- **Cero dependencias npm nuevas obligatorias:** Se reutilizan `@radix-ui/react-dropdown-menu` y `@radix-ui/react-dialog` ya instalados en `[repo: package.json:29-30]` para el botón de acciones `⋯` y un menú contextual posicionado controlado por teclado/ratón en las tarjetas, evitando añadir `@radix-ui/react-context-menu` salvo decisión contraria en `§7`.
- **Frontera IPC estricta y capacidades (`docs/constitution.md §3.1`, `stacks/tauri.md §1–§3`):** Se implementan únicamente los 2 comandos `v1` ya planificados en `[contrato: docs/contracts/ipc.md §3]` (`fs_duplicate_sheet` y `fs_create_sheet_after`), ambos ejecutados dentro de `tokio::task::spawn_blocking`, sin `unwrap()`/`expect()`/`panic!()` en `src-tauri/src/commands/*.rs`, con sincronización atómica entre `lib.rs`, `build.rs`, `src-tauri/capabilities/default.json`, `docs/contracts/ipc.md`, `src/ipc/bindings.ts` y `src/bridge/clioBridge.ts`.
- **Supresión quirúrgica del menú nativo (`[spec: REQ-1001]`):** Bloquear `contextmenu` del navegador únicamente fuera de campos editables de texto (`input`, `textarea`, `[contenteditable="true"]`, `.cm-content`) para conservar copiar/cortar/pegar y sugerencias ortográficas al escribir.
- **Preservación de selectores y términos naturales (`[spec: REQ-904]`):** Mantener intactos los `data-testid` existentes (`corkboard-view`, `corkboard-card-*`, `corkboard-synopsis-*`, `corkboard-origin-badge-*`, `exit-corkboard-btn`) y usar exclusivamente terminología natural localizada (*Tablero de tarjetas*, *Vista continua*, *Versiones guardadas*) en `en.json` y `es.json`.
- **Regla estricta de pruebas Rust (`AGENTS.md §4`):** Toda ejecución de tests Rust usa **exactamente** `cargo test --manifest-path src-tauri/Cargo.toml` (sin `--lib`, `--workspace` ni filtros).

---

## 1. Contexto y Anclaje

Este plan implementa íntegramente [`docs/specs/etapa-10/spec.md`](spec.md) (`REQ-1001` a `REQ-1007`) cerrando la brecha `GAP-06` de [`docs/contracts/audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md) y liquidando la deuda `DEBT-009` de [`docs/debt-register.md`](../../debt-register.md):

- **Tablero de tarjetas y tarjetas actuales (`[spec: REQ-1002]`, `[spec: REQ-1005]`, `[spec: REQ-1006]`, `[spec: REQ-1007]`):** `[repo: src/components/corkboard/CorkboardView.tsx:39-345]`.
- **Bloqueo global de menú nativo en áreas no editables (`[spec: REQ-1001]`):** `[repo: src/components/shell/AppShell.tsx:184-258]`.
- **Operaciones de carpeta, orden, movimiento, renombrado y papelera (`[spec: REQ-1003]`, `[spec: REQ-1004]`, `[spec: REQ-1006]`):** `[repo: src/store/workspaceStore.ts:37-65,835-1040]`, `[repo: src-tauri/src/services/workspace_service.rs]`, `[repo: src-tauri/src/commands/workspace.rs]`.
- **Edición de estado, versiones guardadas, vista dividida y exportación (`[spec: REQ-1002]`, `[spec: REQ-1007]`):** `[repo: src/store/inspectorStore.ts:29-33,73-130]`, `[repo: src/store/workbenchViewStore.ts:25,60-85]`, `[repo: src/store/exportStore.ts:178,226-260]`, `[repo: src/store/glueStore.ts]`.
- **Frontera IPC y puente TS (`[spec: REQ-1003]`):** `[contrato: docs/contracts/ipc.md §3]`, `[repo: src-tauri/src/lib.rs]`, `[repo: src-tauri/build.rs]`, `[repo: src-tauri/capabilities/default.json]`, `[repo: src/ipc/bindings.ts]`, `[repo: src/bridge/clioBridge.ts]`.

---

## 2. Arquitectura y Componentes

| Área | Piezas reutilizadas / nuevas (`[repo]`) | Responsabilidad en Etapa 10 |
| :--- | :--- | :--- |
| **Backend: duplicado y creación posicional** | `[repo: src-tauri/src/services/workspace_service.rs]`, `[repo: src-tauri/src/commands/workspace.rs]`, `[repo: src-tauri/src/lib.rs]`, `[repo: src-tauri/build.rs]`, `[repo: src-tauri/capabilities/default.json]`, `[repo: src/bridge/clioBridge.ts]` | Implementar `fs_duplicate_sheet` (copia atómica con sufijo no colisionante e inserción inmediata tras el original en `.order.json`) y `fs_create_sheet_after` (creación atómica posicionada inmediatamente después de `after_file_name`), ambos en `spawn_blocking` con soporte equivalente en el fallback navegador de `clioBridge.ts` (`[spec: REQ-1002]`, `[spec: REQ-1003]`). |
| **Guardia global de `contextmenu`** | `[repo: src/components/shell/AppShell.tsx:184-258]` | Registrar listener en fase de captura sobre `document`/`AppShell` que prevenga el menú contextual del navegador en cualquier elemento no editable, preservando el menú de texto dentro de `input`, `textarea`, `[contenteditable="true"]` y `.cm-content` (`[spec: REQ-1001]`). |
| **Acciones posicionales y en lote en `workspaceStore`** | `[repo: src/store/workspaceStore.ts:835-1040]` | Añadir `duplicateSheet(relPath)`, `createSheetAfter(afterRelPath, name?)`, `sequenceSheet(relPath, position, freezeAutoOrder?)` (*first / prev / next / last*), y helpers seguros de lote (cambiar estado, mover, enviar a papelera) realizando *flush* previo si alguna hoja afectada está abierta y sucia en el editor (`[spec: REQ-1003]`, `[spec: REQ-1004]`, `[spec: REQ-1007]`). |
| **Menú contextual y botón `⋯` de tarjeta** | Nuevo `[repo: src/components/corkboard/CardContextMenu.tsx]`, `[repo: src/components/corkboard/CorkboardView.tsx:47-165]` | Mostrar menú propio al hacer clic derecho, pulsar `⋯` o `Shift+F10` sobre una tarjeta con las 11 acciones requeridas (**Abrir en editor**, **Abrir en vista dividida**, **Nueva tarjeta después de esta**, **Duplicar hoja**, **Secuenciar ▸**, **Mover a carpeta ▸**, **Estado ▸**, **Renombrar**, **Guardar versión**, **Exportar esta hoja…**, **Mover a la papelera**), deshabilitando edición de metadatos/duplicación en archivos remotos o YAML malformado (`[spec: REQ-1002]`). |
| **Barra de herramientas del tablero y ordenamiento** | `[repo: src/components/corkboard/CorkboardView.tsx:260-310]` | Integrar en la cabecera del tablero el botón **+ Nueva tarjeta**, selector de criterio de orden (*Manual, Título A–Z/Z–A, Modificación reciente, Conteo de palabras*), botón **Fijar orden actual como manual** y conmutador **Incluir subcarpetas**; deshabilitar el reordenamiento manual en vistas globales/filtradas con etiqueta explicativa (`[spec: REQ-1005]`). |
| **Renombrado en línea `F2`, teclado `Alt+Flechas` y selección múltiple** | `[repo: src/components/corkboard/CorkboardView.tsx:47-345]` | Soportar enfoque por teclado en tarjetas, renombrado en línea con `F2` (validando vacíos/colisiones y conservando posición en `.order.json`), secuenciación rápida con `Alt+ArrowUp`/`Alt+ArrowDown`/`Alt+ArrowLeft`/`Alt+ArrowRight`, y selección múltiple (`Ctrl+clic` / `Shift+clic`) con barra flotante/fija de acciones en lote (`[spec: REQ-1003]`, `[spec: REQ-1006]`, `[spec: REQ-1007]`). |

---

## 3. Interfaces y Contratos

### 3.1 Nuevos contratos IPC `v1` (`[contrato: docs/contracts/ipc.md §3]`, `[spec: REQ-1002]`, `[spec: REQ-1003]`)

- **`fs_duplicate_sheet(rel_path: String) -> Result<CreateSheetResult, AppError>`:**
  - Resuelve ruta calificada multi-raíz (`root::<id>::<rel>`) vía `path_guard`.
  - Rechaza con `CloudPlaceholder` si es archivo remoto sin descargar o con `MalformedFrontmatter` si tiene cabecera YAML dañada (`[spec: REQ-1002]`).
  - Genera un nombre hermano único (`<nombre> (copia).md`, `<nombre> (copia 2).md`, …), copia el contenido atómicamente, inserta el nuevo archivo inmediatamente después del original en el `.order.json` de la carpeta padre, actualiza el índice incremental y retorna `CreateSheetResult` con el `WorkspaceSnapshot` y el `SheetSummary` creado.
- **`fs_create_sheet_after(parent_rel_path: String, after_file_name: String, name: String) -> Result<CreateSheetResult, AppError>`:**
  - Valida `parent_rel_path` y `name`; crea el archivo `.md` atómicamente en la carpeta padre e inserta su `file_name` inmediatamente después de `after_file_name` en `.order.json` (o al final si `after_file_name` no existiera en el manifiesto), retornando `CreateSheetResult`.
- **Capabilities (`[repo: src-tauri/capabilities/default.json]`):** Añadir `allow-fs-duplicate-sheet` y `allow-fs-create-sheet-after` y promover ambos comandos de la Sección 3 a la Sección 2 en `[contrato: docs/contracts/ipc.md]`.

### 3.2 Contratos en `workspaceStore` y `clioBridge` (`[repo: src/store/workspaceStore.ts]`, `[repo: src/bridge/clioBridge.ts]`)

- `clioBridge.duplicateSheet(relPath)` y `clioBridge.createSheetAfter(parentRelPath, afterFileName, name)` envuelven las firmas generadas en `[repo: src/ipc/bindings.ts]` y replican el mismo comportamiento en el cliente de modo navegador.
- `workspaceStore` expone:
  - `duplicateSheet(relPath: string): Promise<string | null>` (hace *flush* si la hoja está activa y sucia en `editorStore` antes de duplicar).
  - `createSheetAfter(afterRelPath: string, name?: string): Promise<string | null>`.
  - `sequenceSheet(relPath: string, target: 'first' | 'prev' | 'next' | 'last', freezeToManual?: boolean): Promise<boolean>` (calcula el orden final dentro de la carpeta, aplica `setSortRule(folder, 'manual')` si `freezeToManual` es `true`, y persiste con `reorderFolderEntries`).
  - `batchUpdateStatus(relPaths: string[], status: string): Promise<{ applied: number; skipped: number }>` (omite hojas protegidas por `frontmatter_malformed` o `is_cloud_placeholder` reportando conteo aplicado/omitido per `[spec: REQ-1007]`).
  - `batchMoveSheets(relPaths: string[], targetFolderRelPath: string): Promise<{ moved: number; skipped: number }>` (ejecuta *flush* previo si la hoja activa está en el lote).
  - `batchTrashSheets(relPaths: string[]): Promise<{ trashed: number; skipped: number }>`.

---

## 4. Modelo de Datos y Flujo de Estado

1. **Supresión de menú nativo (`[spec: REQ-1001]`):**
   - El manejador `onContextMenu` en `AppShell` inspecciona `event.target`: si coincide con `input, textarea, [contenteditable="true"], .cm-content, .cm-editor`, no llama `preventDefault()` para permitir el menú de texto; en cualquier otra superficie de la interfaz llama `event.preventDefault()`.
2. **Menú contextual y botón `⋯` (`[spec: REQ-1002]`):**
   - Cada `CorkboardCard` mantiene un estado de menú abierto (por clic derecho en `(clientX, clientY)` o desde el botón `⋯` / `Shift+F10`).
   - Si el usuario hace clic derecho sobre una tarjeta que pertenece a la selección múltiple actual, el menú opera sobre todo el lote seleccionado cuando la acción es de lote (*Estado*, *Mover a carpeta*, *Abrir en Vista continua*, *Exportar*, *Mover a papelera*); si hace clic derecho sobre una tarjeta no seleccionada, la enfoca como selección individual.
3. **Secuenciación sin arrastre (`[spec: REQ-1003]`):**
   - Si la carpeta tiene criterio distinto de `'manual'`, elegir **Secuenciar ▸** o pulsar `Alt+Flecha` muestra un diálogo/confirmación inline directa **«Fijar orden actual como manual y aplicar»** que ejecuta `sequenceSheet(..., true)` en un solo clic (`[spec: REQ-1003]`).
   - En vistas globales (*Todas las hojas*, *Filtros inteligentes* o *Modificadas hoy*), las acciones de secuenciación dentro del tablero se deshabilitan con etiqueta explicativa (`[spec: REQ-1005]`).
4. **Mover a carpeta y renombrado `F2` (`[spec: REQ-1004]`, `[spec: REQ-1006]`):**
   - El submenú **Mover a carpeta ▸** lista únicamente las carpetas pertenecientes a la misma raíz montada que la tarjeta (respetando la regla de aislamiento multi-raíz de Etapa 8); si la hoja movida está abierta y sucia en `editorStore`, se guarda antes de moverla y se actualiza `relPath` activa.
   - Pulsar `F2` o elegir **Renombrar** activa un `<input>` en el título de la tarjeta; `Enter` valida nombre no vacío ni duplicado y llama a `renameItem` conservando la posición en `.order.json`; `Escape` cancela sin cambios.
5. **Selección múltiple y barra de lote (`[spec: REQ-1007]`):**
   - `CorkboardView` gestiona `selectedPaths: string[]` y `lastClickedPath: string | null`. Clic simple selecciona 1 tarjeta; `Ctrl+clic` (o `Cmd+clic` en macOS) alterna pertenencia; `Shift+clic` selecciona el rango continuo entre `lastClickedPath` y la tarjeta pulsada.
   - Cuando `selectedPaths.length > 1`, una barra contextual discreta en el tablero muestra el conteo seleccionado y botones directos para **Estado**, **Mover a carpeta**, **Vista continua**, **Exportar** y **Papelera**, además de **Limpiar selección** (`Escape`).

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED)

En Fase 6 cada tarea inicia con prueba fallida (`RED`) antes de escribir producción:

| Requisito | Archivo de prueba objetivo | Casos verificados (RED → GREEN) |
| :--- | :--- | :--- |
| `REQ-1002`, `REQ-1003` | `[repo: src-tauri/src/services/workspace_service.rs]` (tests Rust) | `fs_duplicate_sheet` crea copia atómica con sufijo único e inserta tras el original en `.order.json`; `fs_create_sheet_after` posiciona tras `after_file_name`; rechazo en `CloudPlaceholder` y `MalformedFrontmatter`; verificación `specta` (`cargo test --manifest-path src-tauri/Cargo.toml`). |
| `REQ-1001` | `[repo: src/__tests__/corkboardContextMenuStage10.test.tsx]` | Clic derecho sobre tarjeta o panel llama `preventDefault()` suprimiendo menú nativo; clic derecho sobre `textarea` de sinopsis o `.cm-content` conserva comportamiento editable de texto. |
| `REQ-1002`, `REQ-1004` | `[repo: src/__tests__/corkboardContextMenuStage10.test.tsx]` | Apertura de menú por clic derecho, `⋯` y `Shift+F10`; ejecución de las 11 acciones (incluidos *Estado ▸*, *Mover a carpeta ▸* con flush previo, *Guardar versión*, *Exportar*, *Papelera*) y deshabilitado seguro en tarjetas de solo lectura. |
| `REQ-1003`, `REQ-1005` | `[repo: src/__tests__/corkboardSequencingStage10.test.tsx]` | *Mover al inicio / antes / después / final*, `Alt+Flechas`, *Nueva tarjeta después de esta*, *Duplicar hoja*, flujo *«Fijar orden actual como manual y aplicar»* cuando la carpeta está en orden automático, barra de herramientas en cabecera con paneles laterales cerrados, y deshabilitado de reordenamiento en «Todas las hojas» / Filtros. |
| `REQ-1006`, `REQ-1007` | `[repo: src/__tests__/corkboardBatchAndRenameStage10.test.tsx]` | Renombrado en línea con `F2` preservando orden manual y rechazando nombres vacíos/duplicados; selección múltiple `Ctrl+clic` y `Shift+clic` con barra de lote aplicando estado, movimiento, Vista continua, exportación y papelera, omitiendo tarjetas con YAML dañado o en la nube con reporte claro. |

- **Gate completo de Fase 7:** `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo test --manifest-path src-tauri/Cargo.toml`, `npm run typecheck`, `npm test`, `npm run build` y auditorías transversales.

---

## 6. Secuenciación y Dependencias

El grafo de tareas para `docs/specs/etapa-10/tasks.md` será acíclico:

- **Base backend y guardias paralelas:** `T-1001` (`fs_duplicate_sheet` + `fs_create_sheet_after` en Rust, capabilities, `bindings.ts` y `clioBridge.ts`) y `T-1002` (guardia global `contextmenu` en `AppShell.tsx`) son independientes entre sí.
- **Estado y acciones del tablero:** `T-1003` (acciones posicionales, secuenciación, movimiento y operaciones en lote en `workspaceStore.ts`) depende de `T-1001`.
- **Interfaz del tablero:** `T-1004` (barra de herramientas integrada: `+ Nueva tarjeta`, selector de orden, *Fijar orden manual*, *Incluir subcarpetas*) y `T-1005` (menú contextual propio + botón `⋯` + atajo `Shift+F10` en `CardContextMenu.tsx` y `CorkboardView.tsx`) dependen de `T-1002` y `T-1003`.
- **Interacciones avanzadas:** `T-1006` (secuenciación con `Alt+Flechas`, confirmación *Fijar orden actual como manual* y renombrado rápido `F2`) y `T-1007` (selección múltiple `Ctrl+clic` / `Shift+clic` y barra de acciones en lote) dependen de `T-1003` y `T-1005`.
- **Cierre:** `T-1008` (Gate de Validación Fase 7, liquidación de `DEBT-009`, informe `iteration-10.md` y preparación de Bloque II) depende de `T-1004`–`T-1007`.

---

## 7. Riesgos y Decisiones Abiertas

- **Colisión de `Alt+Flecha` dentro de `textarea` de sinopsis:** Mientras el usuario edita texto dentro del `<textarea>` de sinopsis de una tarjeta, `Alt+Flecha` debe reservarse para navegación de texto o solo disparar secuenciación cuando el foco está en el contenedor de la tarjeta (`article`), evitando mover tarjetas accidentalmente al editar sinopsis.
- **Menú contextual sin nueva dependencia `@radix-ui/react-context-menu`:** Implementarlo con `@radix-ui/react-dropdown-menu` (para `⋯`) y un menú flotante posicionado accesible (`role="menu"`) reutiliza las dependencias actuales sin ampliar el bundle; si en Fase 6 se prefiriera `@radix-ui/react-context-menu` para submenús nativos de Radix en clic derecho, requeriría aprobar esa dependencia antes de instalarla.
- **Límite de movimiento entre raíces montadas:** En sesiones multi-directorio (Etapa 8), el submenú **Mover a carpeta ▸** muestra solo carpetas de la misma raíz montada para mantener el aislamiento de raíces e índices.
- **Compatibilidad de tests existentes:** Conservar `data-testid="corkboard-view"`, `corkboard-card-*`, `corkboard-synopsis-*` y `corkboard-origin-badge-*` para que `CorkboardView.test.tsx` y `multiRootSession.test.tsx` sigan en verde sin alteraciones.

---

## 8. Matriz de Trazabilidad Obligatoria

| Requisito (`spec.md`) | Criterio (`AC-*`) | Sección del Plan | Prueba RED planificada | Tarea(s) (`tasks.md`) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-1001` — Supresión del menú nativo del navegador | `AC-1001` | `§0`, `§2`, `§4.1` | `corkboardContextMenuStage10.test.tsx` | `T-1002`, `T-1008` |
| `REQ-1002` — Menú contextual completo y botón `⋯` | `AC-1002` | `§2`, `§3.1`, `§4.2` | `corkboardContextMenuStage10.test.tsx` | `T-1001`, `T-1005`, `T-1008` |
| `REQ-1003` — Secuenciación sin arrastre y creación/duplicación posicional | `AC-1003` | `§2`, `§3.1`, `§3.2`, `§4.3` | Rust `workspace_service` tests, `corkboardSequencingStage10.test.tsx` | `T-1001`, `T-1003`, `T-1006`, `T-1008` |
| `REQ-1004` — Mover a carpeta desde submenú sin arrastrar | `AC-1004` | `§2`, `§3.2`, `§4.4` | `corkboardContextMenuStage10.test.tsx` | `T-1003`, `T-1005`, `T-1008` |
| `REQ-1005` — Barra de herramientas integrada del Tablero | `AC-1005` | `§2`, `§4.3` | `corkboardSequencingStage10.test.tsx` | `T-1004`, `T-1008` |
| `REQ-1006` — Renombrado rápido `F2` y sinopsis segura | `AC-1006` | `§2`, `§4.4` | `corkboardBatchAndRenameStage10.test.tsx` | `T-1006`, `T-1008` |
| `REQ-1007` — Selección múltiple y acciones en lote | `AC-1007` | `§2`, `§3.2`, `§4.5` | `corkboardBatchAndRenameStage10.test.tsx` | `T-1003`, `T-1007`, `T-1008` |

---

## 9. Checklist de Salida de Fase 4

- [x] Todos los archivos, símbolos y tipos citados están anclados con `[repo: ...]`, `[spec: ...]`, `[contrato: ...]` o marcados como artefactos nuevos de la etapa.
- [x] Cero bloques de código de implementación en este documento.
- [x] Nuevos contratos IPC (`fs_duplicate_sheet`, `fs_create_sheet_after`) alineados con `[contrato: docs/contracts/ipc.md §3]` y `stacks/tauri.md`.
- [x] Todos los requisitos (`REQ-1001` a `REQ-1007`) y criterios (`AC-1001` a `AC-1007`) cubiertos en la Matriz de Trazabilidad.
- [x] Estrategia TDD (`RED → GREEN`) y dependencias acíclicas definidas para la Fase 5 (`tasks.md`).
