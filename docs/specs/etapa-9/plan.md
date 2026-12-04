# Plan Técnico — Etapa 9: Barra de Menús Homologada, Preferencias (`Ctrl+,`), Cero Spanglish y Paleta Guiada

> **Estado:** ✅ Completada (Iteración 9 — Implementada y verificada en [iteration-9.md](../../reports/iteration-9.md)).
> **Regla anti-alucinación (Fase 4.3):** Toda ruta, símbolo y tipo lleva ancla `[repo: ...]`, `[spec: ...]` o `[contrato: ...]`. **Cero código de implementación** en este documento.

---

## 0. Restricciones Globales

- **Cero nuevos comandos IPC ni nuevas dependencias npm:** Todas las preferencias de usuario (`theme`, `ui_language`, `editor.*`, `ui_zoom_pct`, `editor_zoom_pct`, `spell_language`, `backup_enabled_workspaces`, `hide_empty_folders`) ya existen y persisten mediante `settings_update` (`[contrato: docs/contracts/ipc.md §3]`, `[repo: src/bridge/clioBridge.ts:490-520]`). La interfaz reutiliza `@radix-ui/react-dropdown-menu`, `@radix-ui/react-dialog`, `@radix-ui/react-tooltip`, `cmdk`, `lucide-react`, `sonner`, `@codemirror/commands` y `@codemirror/search` ya declarados en `[repo: package.json:24-39]`, evitando agregar paquetes externos nuevos.
- **Segunda franja dedicada bajo la barra de título (`[spec: REQ-901]`, `[spec: §5]`):** `<MenuBar />` se monta en una segunda franja delgada debajo de `<TitleBar />` dentro de `[repo: src/components/shell/AppShell.tsx]`, evitando colisiones con los controles de ventana y el truncamiento de etiquetas en idiomas extensos, y dejando espacio libre para crecimiento futuro sin incluir botones rotos para capacidades de Etapas 10–12 (`[spec: §1]`).
- **Cero jerga opaca y cero referencias legadas a `NEO` (`[spec: REQ-904]`, `[spec: §5]`):** Toda etiqueta visible reemplaza términos opacos por redacción natural en `es` y `en`: `Corkboard` pasa a **Tablero de tarjetas** / **Card Board**; `Glue` pasa a **Vista continua** / **Continuous View**; `Darlings` pasa a **Recortes guardados** / **Saved Clippings**; `Snapshots` pasa a **Versiones guardadas** / **Saved Versions**; y se eliminan `About NEO` / `Quit NEO` en `[repo: src/i18n/locales/*.json]` y `[repo: src/i18n/index.ts]`.
- **Preservación de selectores `data-testid`:** Todos los atributos `data-testid` vigentes (`toggle-corkboard-btn`, `corkboard-view`, `darlings-pane`, `glue-editor-stack`, `exit-glue-btn`, `sidebar-darlings-btn`, entre otros) permanecen intactos para no romper pruebas de Etapas 0–8; únicamente se ajustan aserciones textuales en tests heredados donde cambie la etiqueta visible por término natural.
- **Aislamiento IPC y regla estricta de pruebas Rust (`AGENTS.md §4`):** Cero llamadas `invoke()` fuera de `[repo: src/bridge/clioBridge.ts]`; toda verificación del backend Rust usa exactamente `cargo test --manifest-path src-tauri/Cargo.toml` sin filtros ni flags extra.
- **Accesibilidad y consistencia visual (`[spec: §4]`):** Navegación 100 % operable por teclado con roles ARIA válidos (`menubar`, `menu`, `menuitem`, `tablist`, `tab`, `tabpanel`, `dialog`) y contraste verificado en los 3 temas (*Claro*, *Papel*, *Noche*) para escritorio `>= 1024px`.

---

## 1. Contexto y Anclaje

Este plan implementa íntegramente [`docs/specs/etapa-9/spec.md`](spec.md) (`REQ-901` a `REQ-907`) cerrando las brechas `GAP-03`, `GAP-04` y `GAP-05` *(capacidades compatibles con el motor actual)* de [`docs/contracts/audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md) y liquidando las deudas `DEBT-007` y `DEBT-008` de [`docs/debt-register.md`](../../debt-register.md):

- **Barra de menús en segunda franja y shell (`[spec: REQ-901]`, `[spec: REQ-902]`):** `[repo: src/components/shell/AppShell.tsx]`, `[repo: src/components/shell/TitleBar.tsx:1-304]` y nuevo `[repo: src/components/shell/MenuBar.tsx]`.
- **Catálogo único de atajos y enlace global (`[spec: REQ-902]`):** `[repo: src/lib/shortcuts.ts:35-134]`, nuevo `[repo: src/lib/shortcutsCatalog.ts]` y `[repo: src/store/appStore.ts:39-81]`.
- **Acciones de edición, formato Markdown y foco en CodeMirror 6 (`[spec: REQ-901]`, `[spec: REQ-905]`, `[spec: REQ-907]`):** `[repo: src/editor/editorActions.ts:1-41]`, `[repo: src/editor/EditorCanvas.tsx:1-250]`, `[repo: src/editor/GlueSheetEditor.tsx:100-220]` y `[repo: src/editor/extensions/smartTypography.ts:40-170]`.
- **Preferencias (`Ctrl+,`) y Referencia Rápida (`F1`) (`[spec: REQ-903]`, `[spec: REQ-907]`):** `[repo: src/store/appStore.ts:39-81]`, nuevos `[repo: src/components/preferences/PreferencesModal.tsx]` y `[repo: src/components/help/QuickReferenceModal.tsx]`.
- **Cobertura `i18n`, terminología natural y reactividad (`[spec: REQ-904]`, `[spec: REQ-905]`):** `[repo: src/i18n/index.ts:1-339]`, `[repo: src/i18n/locales/en.json]`, `[repo: src/i18n/locales/es.json]`, `[repo: src/i18n/locales/*.json]` y componentes montados (`LibrarySidebar.tsx`, `SheetListPane.tsx`, `CorkboardView.tsx`, `InspectorDrawer.tsx`, `DarlingsPane.tsx`, `GlueEditorStack.tsx`, `QuickExportPopover.tsx`, `UnsavedCloseDialog.tsx`, `SmartFilterModal.tsx`, `SnapshotDiffModal.tsx`, `SpellcheckBar.tsx`, `BookshelfOverlay.tsx`).
- **Paleta rápida guiada y búsqueda de hojas/carpetas (`[spec: REQ-906]`):** `[repo: src/components/command/CommandPalette.tsx]`.

---

## 2. Arquitectura y Componentes

| Área | Piezas reutilizadas / nuevas (`[repo]`) | Responsabilidad en Etapa 9 |
| :--- | :--- | :--- |
| **Catálogo único de atajos** | Nuevo `[repo: src/lib/shortcutsCatalog.ts]`, `[repo: src/lib/shortcuts.ts:35-134]`, `[repo: src/store/appStore.ts:39-81]` | Centralizar en una única tabla tipada todos los atajos vigentes por plataforma (`Ctrl` en Windows/Linux, `Cmd` en macOS), formatearlos para `MenuBar`, `CommandPalette`, tooltips y `QuickReferenceModal`, y añadir `Ctrl+,` (Preferencias), `F1` (Ayuda) y `Ctrl+O` (Abrir rápidamente) respetando los atajos del SO dentro del editor (`[spec: REQ-902]`). |
| **Acciones CM6 de edición y marcado** | `[repo: src/editor/editorActions.ts:1-41]`, `[repo: src/editor/EditorCanvas.tsx:65-160]` | Extender `EditorActionHandlers` con `undo`, `redo`, `openFindInSheet`, `pastePlainText`, `focusEditor`, `applyHeading(1..6)`, `toggleInlineFormat`, `toggleList`, `applyBlockStyle` e `insertElement`, conectando `@codemirror/commands` y `@codemirror/search` con manejo seguro si no hay editor montado (`[spec: REQ-901]`, `[spec: REQ-907]`). |
| **Barra de menús en segunda franja** | Nuevo `[repo: src/components/shell/MenuBar.tsx]`, `[repo: src/components/shell/AppShell.tsx]`, `[repo: src/components/shell/TitleBar.tsx:24-80]` | Renderizar bajo `TitleBar` las 6 categorías (**Archivo**, **Edición**, **Marcado**, **Visualización**, **Proyecto**, **Ayuda**) sobre `@radix-ui/react-dropdown-menu` con `role="menubar"`, navegación por teclado (`←`/`→`/`↑`/`↓`/`Enter`/`Escape`), atajos alineados a la derecha, estado deshabilitado cuando falta hoja/carpeta editable y cero ítems fantasma de etapas futuras (`[spec: REQ-901]`, `[spec: REQ-902]`). |
| **Modal de Preferencias (`Ctrl+,`)** | Nuevo `[repo: src/components/preferences/PreferencesModal.tsx]`, `[repo: src/store/appStore.ts:39-81]` | Proveer un diálogo Radix accesible por teclado con 4 pestañas (*General e Idioma*, *Apariencia y Tipografía*, *Editor*, *Respaldos y Sesión*) para configurar los 19 idiomas, tema, zoom, ancho de página, máquina de escribir, enfoque, tipografía inteligente, Vim, política de respaldos por carpeta y privacidad de sesión temporal, con persistencia atómica vía `settings_update` y toast no bloqueante en fallo de escritura (`[spec: REQ-903]`). |
| **Cobertura `i18n`, términos naturales y reactividad** | `[repo: src/i18n/index.ts:1-339]`, `[repo: src/i18n/locales/en.json]`, `[repo: src/i18n/locales/es.json]`, `[repo: src/editor/extensions/smartTypography.ts:40-170]`, componentes montados | Traducir el 100 % de textos visibles en `es` y `en`, sustituir jerga opaca (*Corkboard/Glue/Darlings/Snapshots*) y `About NEO` / `Quit NEO` por términos naturales, asegurar suscripción reactiva a `locale` (y formatos `Intl`) en todos los paneles/modales montados y refrescar las comillas tipográficas de CM6 en `EditorCanvas` y `GlueSheetEditor` al cambiar idioma (`[spec: REQ-904]`, `[spec: REQ-905]`). |
| **Paleta rápida guiada (`Ctrl+K` / `Ctrl+O`)** | `[repo: src/components/command/CommandPalette.tsx]` | Mostrar cada comando con título natural y subtítulo explicativo en el idioma activo, consumir los atajos del catálogo único, añadir búsqueda difusa de hojas y carpetas indexadas entre raíces montadas por título, etiqueta o raíz de origen, y ofrecer un estado vacío claro con botón para limpiar búsqueda o abrir `F1` (`[spec: REQ-906]`, `[spec: REQ-902]`). |
| **Referencia rápida (`F1`) y Acerca de Clio** | Nuevo `[repo: src/components/help/QuickReferenceModal.tsx]`, `[repo: src/store/appStore.ts]` | Mostrar guía consultable de sintaxis Markdown soportada y atajos vigentes en el idioma activo, además del diálogo Acerca de Clio, restaurando el foco exacto al editor activo (`focusEditor()`) al cerrarse con `Escape` sin alterar selección ni scroll (`[spec: REQ-907]`). |

---

## 3. Interfaces y Contratos

### 3.1 Estabilidad de frontera IPC (`[contrato: docs/contracts/ipc.md §3]`)

- No se crean, renombran ni eliminan comandos IPC ni permisos en `src-tauri/capabilities/default.json`; permanecen exactamente los `45` comandos `v1` vigentes en `[contrato: docs/contracts/ipc.md §3]`.
- Toda configuración manipulada desde `<PreferencesModal />` reutiliza las acciones existentes de `[repo: src/store/appStore.ts:39-81]` sobre `clioBridge.settingsUpdate` (`[repo: src/bridge/clioBridge.ts:490-520]`), conservando el contrato de error no bloqueante ante fallos de escritura en disco (`[spec: REQ-903]`).

### 3.2 Catálogo único de atajos (`[repo: src/lib/shortcutsCatalog.ts]`, `[spec: REQ-902]`)

- Se define un registro único tipado (`SHORTCUTS_CATALOG`) indexado por `ShortcutId` estable (cubriendo paneles `Ctrl+1..4`, paleta `Ctrl+K`, abrir rápido `Ctrl+O`, guardar `Ctrl+S`, nueva hoja `Ctrl+N`, nueva carpeta `Ctrl+Shift+N`, exportación rápida `Ctrl+6`, zoom UI/editor, vista continua/tablero/dividida, máquina de escribir, enfoque, ortografía `F7`, preferencias `Ctrl+,` y ayuda `F1`).
- Cada entrada declara categoría, clave de traducción, descriptor para Windows/Linux (`Ctrl+...`), descriptor para macOS (`⌘...` / `Cmd+...`) y marca de ámbito (`global` vs `editor-safe`).
- La función pura `formatShortcut(id, platform)` es la única fuente consumida por `<MenuBar />`, `<CommandPalette />`, tooltips de `<TitleBar />` / `<SheetListPane />` y `<QuickReferenceModal />`, garantizando cero divergencias (`[spec: AC-902]`).

### 3.3 Extensión de `EditorActionHandlers` (`[repo: src/editor/editorActions.ts]`, `[spec: REQ-901]`, `[spec: REQ-907]`)

- Se amplía `EditorActionHandlers` (`[repo: src/editor/editorActions.ts:3-15]`) y su despachador `editorActions` (`[repo: src/editor/editorActions.ts:17-41]`) con manejadores opcionales seguros:
  - Edición: `undo()`, `redo()`, `openFindInSheet()`, `pastePlainText()`, `focusEditor()`.
  - Marcado de bloque y línea: `applyHeading(level: 1 | 2 | 3 | 4 | 5 | 6)`, `toggleList(kind: 'bullet' | 'ordered' | 'task')`, `applyBlockStyle(kind: 'quote' | 'codeblock' | 'hr')`.
  - Marcado en línea e inserción: `toggleInlineFormat(kind: 'bold' | 'italic' | 'highlight' | 'strike' | 'code')`, `insertElement(kind: 'link' | 'image' | 'footnote' | 'comment' | 'table')`.
- Cuando no existe editor activo (`selectedSheetRelPath === null` o vista de solo lectura), los ítems dependientes en `<MenuBar />` permanecen visualmente deshabilitados (`disabled`) y el despachador retorna `false` sin lanzar excepciones (`[spec: REQ-901]`).

### 3.4 Estado de modales en `appStore` (`[repo: src/store/appStore.ts]`)

- Se añaden a `AppState` (`[repo: src/store/appStore.ts:39-81]`):
  - `preferencesOpen: boolean` y `setPreferencesOpen(open: boolean)`.
  - `quickReferenceOpen: boolean` y `setQuickReferenceOpen(open: boolean)`.
  - `aboutOpen: boolean` y `setAboutOpen(open: boolean)`.
  - `commandPaletteMode: 'all' | 'documents'` y `openCommandPalette(mode?: 'all' | 'documents')` para distinguir `Ctrl+K` (comandos + búsqueda) de `Ctrl+O` (salto directo a hojas/carpetas).

### 3.5 Terminología natural, `i18n` y tipografía inteligente (`[repo: src/i18n/index.ts]`, `[repo: src/editor/extensions/smartTypography.ts]`, `[spec: REQ-904]`, `[spec: REQ-905]`)

- `[repo: src/i18n/index.ts]` y `[repo: src/i18n/locales/en.json]` / `[repo: src/i18n/locales/es.json]` mantienen paridad completa `100 %` para todas las claves activas de la interfaz, aplicando la cadena de respaldo `variante regional → idioma base → inglés` (`[spec: REQ-904]`) sin exponer claves crudas ni términos opacos (*Corkboard*, *Glue*, *Darlings*, *Snapshots*, *Scrivenings*) ni nombres legados `About NEO` / `Quit NEO`.
- Todos los componentes visibles se suscriben reactivamente a `locale` en `useAppStore`, actualizando etiquetas, fechas (`Intl.DateTimeFormat`) y contadores (`Intl.NumberFormat`) en el mismo ciclo de render sin recargar la ventana (`[spec: REQ-905]`).
- `smartTypographyExtension` (`[repo: src/editor/extensions/smartTypography.ts:40-170]`) acepta `locale` en `SmartTypographyConfig` y reconfigura su compartimento en `[repo: src/editor/EditorCanvas.tsx:215-235]` y `[repo: src/editor/GlueSheetEditor.tsx:195-210]` cuando cambia `locale`, adaptando las comillas tipográficas al idioma activo (`[spec: REQ-905]`).

---

## 4. Modelo de Datos y Flujo de Estado

1. **Navegación y estado de `<MenuBar />` (`[spec: REQ-901]`):**
   - Debajo de `<TitleBar />`, `<MenuBar />` renderiza 6 botones disparadores en un contenedor `role="menubar"` con *roving tabindex* (`←`/`→` mueve el foco entre categorías; si un menú está abierto, `←`/`→` transiciona al menú adyacente).
   - Cada menú usa `@radix-ui/react-dropdown-menu` con `↑`/`↓`/`Enter`/`Escape`, ítem deshabilitado cuando requiere hoja/carpeta activa inexistente y alineación del atajo a la derecha usando `formatShortcut(id, platform)`.
   - Ningún ítem de Etapas 10–12 (menú contextual de tablero, Regex global, Fusión, Plantillas, Outliner, Poesía, Pestañas) se expone como botón roto (`[spec: §1]`).
2. **Flujo de `<PreferencesModal />` (`[spec: REQ-903]`):**
   - Al pulsar `Ctrl+,` (`Cmd+,` en macOS) o **Archivo → Preferencias…**, `appStore.setPreferencesOpen(true)` abre el diálogo sobre `@radix-ui/react-dialog` con 4 pestañas ARIA navegables por teclado (`ArrowLeft`/`ArrowRight`): *General e Idioma* (selector de los 19 idiomas), *Apariencia y Tipografía* (tema Claro/Papel/Noche, zoom UI/editor, ancho de página), *Editor* (máquina de escribir, modo enfoque, tipografía inteligente, modo Vim) y *Respaldos y Sesión* (respaldo diario opt-in por carpeta, ocultar carpetas vacías y nota explícita sobre inicio limpio de sesión).
   - Cada cambio invoca la acción correspondiente de `appStore`, aplica de inmediato el estado en memoria y ejecuta `clioBridge.settingsUpdate`; si la escritura en disco falla, el cambio en sesión se conserva y se muestra un toast de error no bloqueante (`[spec: REQ-903]`).
3. **Reactividad de idioma y comillas CM6 (`[spec: REQ-905]`):**
   - `setLocale(code)` actualiza `setActiveLocale(code)` y `locale` en `appStore`; los paneles (`LibrarySidebar`, `SheetListPane`, `CorkboardView`, `InspectorDrawer`, `DarlingsPane`, `GlueEditorStack`, `QuickExportPopover`, `BookshelfOverlay`, `SpellcheckBar`, `MenuBar`, `CommandPalette`, modales) se re-renderizan de inmediato, y los `useEffect` de compartimentos en `EditorCanvas` y `GlueSheetEditor` propagan el nuevo `locale` a `smartTypographyExtension`.
4. **Paleta rápida guiada (`[spec: REQ-906]`):**
   - `CommandPalette` combina dos grupos claros en el idioma activo: (a) **Acciones del estudio**, donde cada comando muestra título natural + descripción breve explicativa + atajo de `shortcutsCatalog`, y (b) **Hojas y carpetas en sesión**, indexadas desde `mountedRoots` y `snapshot` con búsqueda difusa por título, etiquetas e insignia de raíz/subcarpeta; seleccionar una hoja la abre de inmediato con `Enter`.
   - Si la consulta no tiene coincidencias, muestra un estado vacío claro con botones para **Limpiar búsqueda** o **Abrir referencia rápida (`F1`)**.
5. **Referencia rápida (`F1`) y restauración de foco (`[spec: REQ-907]`):**
   - Al abrir `<QuickReferenceModal />` con `F1` o **Ayuda → Referencia rápida de atajos y sintaxis**, muestra pestañas o secciones filtrables de sintaxis Markdown (`#`, `**`, `==`, `%%...%%`, `[^nota]`, tablas, bloques) y todos los atajos vigentes de `shortcutsCatalog` en el idioma activo.
   - Al cerrar con `Escape` o botón de cierre, si había una hoja abierta, invoca `editorActions.focusEditor()` en `requestAnimationFrame` para devolver el cursor al editor activo sin alterar selección ni desplazamiento (`[spec: REQ-907]`).

---

## 5. Estrategia de Pruebas (TDD — Evidencia RED)

En Fase 6 cada tarea inicia con prueba fallida (`RED`) antes de escribir producción:

| Requisito | Archivo de prueba objetivo | Casos verificados (RED → GREEN) |
| :--- | :--- | :--- |
| `REQ-902` | `[repo: src/__tests__/shortcutsCatalogStage9.test.ts]` | Paridad exacta de atajos entre catálogo, tooltips, menú, paleta y referencia rápida en `windows` y `macos`; detección de `Ctrl+,`, `F1` y `Ctrl+O` sin pisar atajos de edición del SO dentro del editor. |
| `REQ-901` | `[repo: src/__tests__/editorActionsStage9.test.ts]` | Ejecución real de encabezados H1–H6, negrita/cursiva/resaltado/tachado, listas, bloques, inserciones, `undo`/`redo`, `pastePlainText` y `focusEditor`, más retorno seguro sin errores cuando no hay editor activo. |
| `REQ-901`, `REQ-902` | `[repo: src/__tests__/menuBarStage9.test.tsx]` | Renderizado en segunda franja bajo `TitleBar` con las 6 categorías, navegación por teclado (`←`/`→`/`↑`/`↓`/`Enter`/`Escape`), ítems dependientes deshabilitados sin hoja activa y ausencia de botones rotos de etapas futuras. |
| `REQ-903`, `REQ-905` | `[repo: src/__tests__/preferencesModalStage9.test.tsx]` | Apertura con `Ctrl+,`, navegación por pestañas con teclado, selector de los 19 idiomas, guardado vía `settingsUpdate`, y conservación en memoria + toast no bloqueante cuando falla la escritura en disco. |
| `REQ-904`, `REQ-905` | `[repo: src/__tests__/i18nReactivityStage9.test.tsx]` | Cambio de idioma en vivo (`en` ↔ `es`) re-renderizando paneles, contadores, barra de menús y comillas tipográficas CM6 sin reiniciar. |
| `REQ-906`, `REQ-902` | `[repo: src/__tests__/commandPaletteStage9.test.tsx]` | Títulos naturales + descripciones claras en cada comando, atajos homologados, búsqueda difusa de hojas/carpetas entre raíces montadas con salto por `Enter`, y estado vacío con acciones de recuperación. |
| `REQ-907`, `REQ-902` | `[repo: src/__tests__/quickReferenceStage9.test.tsx]` | Apertura con `F1` y desde Ayuda, visualización localizada de sintaxis y atajos, cierre con `Escape` y restauración de foco al editor sin alterar selección ni scroll. |
| `REQ-904`, `REQ-902` | `[repo: src/__tests__/i18nCoverageStage9.test.ts]` | Auditoría automatizada con `0` claves faltantes en `es` y `en`, `0` cadenas legadas `About NEO` / `Quit NEO`, y `0` ocurrencias visibles de jerga opaca (`Glue` / `Darlings` / `Corkboard`). |

- **Gate completo de Fase 7 (al cierre de Etapa 9):** `cargo test --manifest-path src-tauri/Cargo.toml`, `cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings`, `cargo fmt --manifest-path src-tauri/Cargo.toml --check`, `npm run typecheck`, `npm test`, `npm run build` y auditorías transversales (`check-ipc`, `check-capabilities`, `check-unsafe`, `check-async-blocking`, `check-todos`).

---

## 6. Secuenciación y Dependencias

El grafo de tareas de [`docs/specs/etapa-9/tasks.md`](tasks.md) es acíclico:

- **Base paralela inicial:** `T-901` (catálogo único de atajos y flags modales en `appStore`) y `T-902` (acciones de edición/marcado/foco en `EditorCanvas` y `editorActions`) no dependen entre sí.
- **Capa de shell y modales:** `T-903` (`<MenuBar />` en segunda franja) depende de `T-901` y `T-902`; `T-904` (`<PreferencesModal />`) depende de `T-901`; `T-906` (`<CommandPalette />` guiada) y `T-907` (`<QuickReferenceModal />` `F1`) dependen de `T-901` y `T-902`.
- **Capa de terminología y reactividad:** `T-905` (cobertura 100 % `i18n`, términos naturales, eliminación de `NEO` y reactividad en paneles + CM6) consolida todas las claves creadas en `T-903`, `T-904`, `T-906` y `T-907`.
- **Auditoría y cierre:** `T-908` (suite automatizada de cobertura `i18n`, cero jerga y homologación de atajos) depende de `T-903`..`T-907`; `T-909` (Gate Fase 7 + cierre Fase 8 y preparación de Checkpoint Manual de UI #1) depende de `T-908`.

---

## 7. Riesgos y Decisiones Abiertas

- **Aserciones textuales en pruebas heredadas (Etapas 3–6):** Al sustituir etiquetas visibles como *Glue*, *Darlings* o *Corkboard* por términos naturales (*Vista continua* / *Continuous View*, *Recortes guardados* / *Saved Clippings*, *Tablero de tarjetas* / *Card Board*), las pruebas unitarias previas que buscaban las cadenas literales antiguas deberán actualizarse en `T-908` manteniendo sin cambios todos sus `data-testid`.
- **Portapapeles en «Pegar sin formato» (`pastePlainText`):** En entornos donde `navigator.clipboard.readText()` no esté disponible o sea denegado (p. ej. JSDOM o permisos restringidos), el manejador capturará el fallo de forma segura y avisará con toast discreto sin romper la sesión.
- **Ortografía y formato regional tras cambiar idioma:** El cambio de `ui_language` actualiza de inmediato textos, formatos `Intl` y comillas tipográficas; el cambio independiente de `spell_language` sigue estando disponible de forma explícita en Preferencias para escritores bilingües.
- **Alcance estricto de `MenuBar`:** Quedan excluidas de `MenuBar` en Etapa 9 las acciones exclusivas de Etapas 10–12 (menú contextual del tablero, Regex global, Fusión, Plantillas, `incluir_en_compilacion`, Outliner, Modo Poesía y múltiples pestañas) conforme a `[spec: §1]`.

---

## 8. Matriz de Trazabilidad Obligatoria

| Requisito (`spec.md`) | Criterio (`AC-*`) | Sección del Plan | Prueba RED planificada | Tarea(s) (`tasks.md`) |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-901` — Barra de menús en segunda franja | `AC-901` | `§2`, `§3.3`, `§4.1` | `editorActionsStage9.test.ts`, `menuBarStage9.test.tsx` | `T-902`, `T-903`, `T-909` |
| `REQ-902` — Homologación de atajos de teclado | `AC-902` | `§2`, `§3.2` | `shortcutsCatalogStage9.test.ts`, `menuBarStage9.test.tsx`, `i18nCoverageStage9.test.ts` | `T-901`, `T-903`, `T-906`, `T-907`, `T-908`, `T-909` |
| `REQ-903` — Ventana modal de Preferencias (`Ctrl+,`) | `AC-903` | `§2`, `§3.1`, `§3.4`, `§4.2` | `preferencesModalStage9.test.tsx` | `T-901`, `T-904`, `T-909` |
| `REQ-904` — Cobertura 100 % `i18n`, términos naturales, cero Spanglish | `AC-904` | `§0`, `§2`, `§3.5` | `i18nReactivityStage9.test.tsx`, `i18nCoverageStage9.test.ts` | `T-905`, `T-908`, `T-909` |
| `REQ-905` — Reactividad inmediata al cambiar idioma | `AC-905` | `§2`, `§3.5`, `§4.3` | `preferencesModalStage9.test.tsx`, `i18nReactivityStage9.test.tsx` | `T-904`, `T-905`, `T-908`, `T-909` |
| `REQ-906` — Paleta `Ctrl+K` guiada y búsqueda de hojas | `AC-906` | `§2`, `§3.4`, `§4.4` | `commandPaletteStage9.test.tsx` | `T-901`, `T-906`, `T-909` |
| `REQ-907` — Referencia rápida (`F1`) y retorno de foco | `AC-907` | `§2`, `§3.3`, `§4.5` | `quickReferenceStage9.test.tsx` | `T-901`, `T-902`, `T-907`, `T-909` |

---

## 9. Checklist de Salida de Fase 4

- [x] Todos los archivos, símbolos y tipos citados están anclados con `[repo: ...]`, `[spec: ...]`, `[contrato: ...]` o marcados como artefactos nuevos de la etapa.
- [x] Cero bloques de código de implementación en este documento.
- [x] Confirmada estabilidad total de la frontera IPC (`45` comandos `v1` vigentes, sin comandos nuevos ni cambios en `capabilities/default.json`).
- [x] Todos los requisitos (`REQ-901` a `REQ-907`) y criterios (`AC-901` a `AC-907`) cubiertos en la Matriz de Trazabilidad.
- [x] Estrategia TDD (`RED → GREEN`) y dependencias acíclicas definidas para la Fase 5 (`tasks.md`).
