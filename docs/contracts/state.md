# Modelo de Estado Compartido y Fuente de Verdad — Proyecto Clio

> **Propósito:** Prevenir la deuda más costosa en aplicaciones Tauri: doble fuente de verdad, condiciones de carrera (*race conditions*) y estados obsoletos entre Disco, Rust y WebView.

---

## 1. Principio Rector de Propiedad de Estado

Cada entidad de Clio tiene **una sola fuente de verdad autoritativa**. Los demás participantes mantienen únicamente proyecciones derivadas o borradores efímeros en vuelo con un protocolo explícito de sincronización.

---

## 2. Matriz de Entidades y Fuentes de Verdad

| Entidad | Fuente de Verdad | Proyección en Rust (`tauri::State`) | Proyección en Frontend (`React 19` + `zustand` / `CM6`) | Mecanismo de Sincronización |
| :--- | :--- | :--- | :--- | :--- |
| **Contenido de hoja (`.md` cuerpo)** | Archivo `.md` en disco (con borrador en vuelo en `CM6` mientras está *dirty*) | Caché transitoria durante lectura/escritura + tabla de *Write Fingerprints* | Buffer imperativo `EditorState` en `CodeMirror 6` + `diskHash` base | `invoke('sheet_read')` al abrir; `invoke('sheet_save')` *debounced* 800 ms + *flush*; push externo vía `fs://workspace-delta`. |
| **Metadatos YAML de hoja** (`id`, `goal`, `keywords`, `synopsis`, `status`, `.bib`) | Cabecera YAML del `.md` en disco | `WorkspaceIndex` (`DashMap` puro en memoria; sin SQLite por decisión `8B`) | `WorkspaceStore` (`zustand` en `React 19` para Inspector, Lista y Corkboard) | `invoke('sheet_update_meta')` actualiza disco y reindexa en Rust; emite delta si cambia desde fuera. `CM6` nunca edita el YAML directamente. |
| **Árbol de carpetas y orden manual** | Directorios en disco + `.order.json` por carpeta | `WorkspaceIndex` + watcher `notify-debouncer-full` | `WorkspaceStore` (árbol reactivo en Panel 1 y orden en Panel 2) | Actualización optimista en UI seguida de `invoke('folder_set_order')`; reconciliación autoritativa ante `fs://workspace-delta`. |
| **Conteo de palabras y metas agregadas** | Derivado en Rust (`unicode-segmentation`) sobre archivos en disco | `WorkspaceIndex` (totales por hoja y acumulados por grupo) | Conteo instantáneo local en `CM6` para la hoja activa; totales de grupo desde `WorkspaceStore` | Rust recalcula y devuelve total autoritativo en cada `sheet_save` o cambio externo. |
| **Contabilidad diaria (`dailyCounts`)** | Registro de progreso del proyecto en `.clio/` | Servicio de estadísticas en Rust | Anillos SVG e historial en `InspectorDrawer` | Rust actualiza únicamente con delta neto de escritura (heredando la regla `wordsFromDisk` de NEO: leer de disco o mover texto no infla el conteo diario). |
| **Instantáneas (*Snapshots*)** | Archivos inmutables en `.clio/snapshots/<sheet_id>/` | `SnapshotService` (lectura y diffs con `similar`) | Lista cronológica y vista `@codemirror/merge` bajo demanda | `invoke('snapshot_take')` y `invoke('snapshot_diff')` bajo demanda; nunca se precargan en memoria al arrancar. |
| **Recortes rescatados (*Darlings*)** | `.clio/darlings.json` | `DarlingsService` | Bandeja reactiva en Panel 1 / Inspector | `invoke('darling_stash')` y comandos de restauración/eliminación. |
| **Estado efímero de interfaz (Layout y Selección)** | Frontend (`LayoutStore` + `localStorage` por dispositivo) | Ninguna (salvo geometría nativa gestionada por `tauri-plugin-window-state`) | Paneles visibles (`Ctrl+1/2/3/4`), modo Lista vs Corkboard, Split View activo, selección múltiple *Glue*, zoom por vista | Local en el dispositivo (heredando `DEVICE_LOOK` de NEO para que dos equipos sincronizados no se pisen el tema ni el zoom). |
| **Preferencias globales y secretos** | Carpeta de configuración de la app (`app_config_dir`) + `keyring` del SO | `SettingsState` | Hidratado al inicio mediante `app_bootstrap` | `invoke('app_bootstrap')` en arranque y `invoke('settings_update')` al cambiar preferencias. |

---

## 3. Reglas de Resolución de Conflictos y Concurrencia

1. **Supresión de eco propio (*Write Fingerprints*):** Toda escritura iniciada por Clio registra `(ruta, sha256, timestamp)` en Rust antes de renombrar el archivo temporal. Los eventos de `notify` que coincidan con esa huella dentro de la ventana de debounce se descartan para no interrumpir la escritura ni resetear el cursor de `CodeMirror 6`.
2. **Cambio externo sobre hoja limpia (sin ediciones pendientes en `CM6`):** El frontend adopta el nuevo contenido y actualiza `diskHash` preservando posición de scroll cuando sea posible.
3. **Cambio externo sobre hoja sucia (*dirty*, con ediciones locales sin guardar):**
   - Prohibido sobrescribir el buffer del escritor y prohibido sobrescribir el archivo remoto en silencio.
   - Se mantiene el texto actual en el editor, se crea una hoja hermana de conflicto con la versión externa y se emite `fs://conflict-resolved` para notificar de forma discreta.
4. **Orden de guardado en Modo *Glue*:** Cada instancia de `CodeMirror 6` dentro de `<GlueEditorStack />` administra su propio estado `dirty` y `expectedHash`; las hojas no tocadas jamás disparan `sheet_save`.
5. **Reconstrucción de caché:** Si `.clio-cache.sqlite` falta o está corrupto, Rust lo elimina y lo reconstruye automáticamente desde los `.md` del disco sin error visible para el usuario.

---

## 4. Evolución de Estado Planificada (Roadmap `v1.1` / `v1.2`)

> **Estado:** `PLANIFICADO` — define la propiedad autoritativa que guiará las Etapas 7 a 12 para corregir `GAP-07` a `GAP-10` sin duplicar fuentes de verdad.

| Entidad o flujo | Cambio de propiedad / sincronización planificado | Etapa |
| :--- | :--- | :--- |
| **Árbol de carpetas y conteo perezoso (`WorkspaceIndex`)** | Rust deja de expandir y leer recursivamente ramas sin interés en el arranque; mantiene carga perezosa padre → hijo (con recorrido ligero solo de nombres `.md` si se solicita conteo global, sin leer cuerpos de archivos binarios/multimedia) y aplica **actualizaciones incrementales** tras `sheet_save`, `fs_create_*`, `fs_rename_item` y `fs_trash_item` en lugar de re-escanear el árbol entero. | Etapa 7 |
| **Vigilancia `notify` (`WorkspaceWatcher`)** | El filtro de ignorados y extensión `.md`/`.markdown` se evalúa **antes** de inspeccionar metadatos o leer bytes para *Write Fingerprints*, evitando lecturas en RAM de archivos multimedia o descargas temporales dentro del árbol. | Etapa 7 |
| **Respaldos `.zip` en streaming** | El servicio de respaldo escribe por streaming directo a archivo temporal (`.tmp`) sin acumular el archivo comprimido completo en RAM, restringido exclusivamente a archivos del proyecto (`.md`, `.markdown`, `.bib`, `.clio/` e imágenes referenciadas bajo umbral seguro) y sujeto a política configurable (`backup_auto_daily`). | Etapa 7 |
| **Alcance de vista y filtros locales de carpeta (`LayoutStore` / `WorkspaceStore`)** | El estado efímero de navegación incorpora `includeSubfolders` (ver solo hojas directas vs. incluir subcarpetas) y `hideEmptyFolders` (ocultar carpetas sin `.md`), persistidos como preferencia local de dispositivo en `UserSettings` cuando corresponda, manteniendo a Disco/Rust como única verdad de las rutas. | Etapa 7 |
| **Sesión Multi-Directorio Temporal y Estantería** | `WorkspaceService` evoluciona de raíz única a mapa de raíces montadas (`mounted_roots`) y `WorkspaceWatcher` independiente por raíz; el estado de sesión en frontend arranca temporal y permite añadir o soltar raíces de una en una haciendo *flush* previo si hay cambios sin guardar; los archivos `.md` con cabeceras YAML y metadatos en las carpetas donde se trabajó permanecen intactos en disco tras soltar cada directorio. | Etapa 8 *(IMPLEMENTADO — Iteración 8)* |
| **Estado efímero de Barra de Menús, Preferencias y Menú Contextual del Corcho** | La apertura/cierre de menús desplegables, modal de Preferencias (`Ctrl+,`) y menú contextual de tarjeta en el Corcho viven exclusivamente en el Frontend (React), sin duplicar estado de negocio; toda mutación de orden, estado o duplicación se confirma contra Rust y sincroniza `WorkspaceStore`. | Etapas 9–10 |
