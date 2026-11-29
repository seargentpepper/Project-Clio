# Taxonomía Única de Errores (`AppError`) — Proyecto Clio

> **Regla SDD (`stacks/tauri.md §1`):** Todo comando `#[tauri::command]` devuelve `Result<T, AppError>`. Queda prohibido devolver `String` ad-hoc o invocar `unwrap()`, `expect()` o `panic!()`. Toda variante nueva se declara primero en este documento antes de escribir código.

---

## 1. Contrato de Serialización

Todo `AppError` que cruce la frontera IPC hacia el Frontend debe serializarse como objeto JSON estructurado con forma consistente:
- `code`: identificador estable en `SCREAMING_SNAKE_CASE` consumido por lógica del frontend (traducible vía `i18n`).
- `category`: dominio de origen (`io`, `sync`, `metadata`, `index`, `export`, `spell`, `import`, `security`, `internal`).
- `message`: descripción técnica segura (sin filtrar secretos ni rutas fuera del workspace) orientada a diagnóstico/logs.
- `user_key`: clave de traducción para mostrar un mensaje comprensible y accionable al escritor cuando aplique.
- `recoverable`: booleano que indica si el usuario puede reintentar o continuar trabajando sin pérdida de datos.

---

## 2. Catálogo Conceptual de Variantes (`AppError`)

> **Estado actual:** Planificado (Fase 0). Las variantes pasarán a estado `ACTIVO` a medida que se implementen sus módulos a partir de la Etapa 0.

| Variante (`AppError`) | Código (`code`) | Cuándo se produce | Política de respuesta al usuario | Etapa | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `InvalidPath` | `SECURITY_INVALID_PATH` | Intento de *path traversal* (`..`, byte nulo o ruta/código fuera de patrón permitido). | Bloquear operación silenciosamente y registrar en log de seguridad. | Etapa 0 | ACTIVO |
| `PermissionDenied` | `IO_PERMISSION_DENIED` | El sistema operativo niega lectura/escritura (ej. Acceso controlado a carpetas en Windows). | Avisar discretamente con opción de elegir otra carpeta (herencia NEO). | Etapa 0 | ACTIVO |
| `NotFound` | `IO_NOT_FOUND` | Hoja, carpeta, instantánea o recurso inexistente en disco o índice. | Reconciliar árbol en `WorkspaceStore` e informar si estaba abierto. | Etapa 1 | ACTIVO |
| `AlreadyExists` | `IO_ALREADY_EXISTS` | Intento de crear o renombrar una carpeta u hoja hacia una ruta ya ocupada (`D-101`). | Rechazar la operación preservando ambos elementos intactos y notificar discretamente. | Etapa 1 | ACTIVO |
| `CloudPlaceholder` | `SYNC_CLOUD_PLACEHOLDER` | Archivo remoto no descargado en OneDrive/Google Drive/iCloud. | Nunca sobrescribir ni bloquear arranque; indicar que espera descarga en la nube. | Etapa 1 | ACTIVO |
| `AtomicWriteFailed` | `IO_ATOMIC_WRITE_FAILED` | Fallo al crear temporal, sincronizar (`sync_all`) o renombrar archivo. | Mantener buffer/preferencia en sesión para reintentar sin descartar cambios. | Etapa 0 | ACTIVO |
| `TrashFailed` | `IO_TRASH_FAILED` | El SO rechaza mover el archivo/carpeta a la papelera (`trash`). | Dejar el archivo intacto en disco y notificar al usuario (regla NEO §1.3). | Etapa 1 | PLANIFICADO |
| `MalformedFrontmatter` | `METADATA_YAML_INVALID` | Cabecera YAML corrupta en un `.md` editado externamente. | Abrir cuerpo en modo seguro sin destruir el encabezado original; avisar discretamente. | Etapa 1 | ACTIVO |
| `ConcurrentConflict` | `SYNC_CONFLICT_DETECTED` | El `expectedHash` del guardado no coincide con el hash actual en disco. | Activar protocolo no destructivo: conservar texto local y guardar versión externa como hoja gemela. | Etapa 2 | PLANIFICADO |
| `IndexCorrupted` | `INDEX_CACHE_CORRUPTED` | Error al leer `.clio-cache.sqlite`. | Auto-recuperación transparente: reconstruir caché desde los `.md` en disco. | Etapa 1 | PLANIFICADO |
| `ExportTemplateNotFound` | `EXPORT_STYLE_NOT_FOUND` | Hoja de estilo (`.typ`, `.css`, `.docx`) o archivo `.csl` inexistente. | Mostrar aviso en Quick Export Popover y ofrecer estilo por defecto. | Etapa 5 | PLANIFICADO |
| `ExportCompileFailed` | `EXPORT_COMPILE_FAILED` | Error de compilación en `Typst`, `Hayagriva` (citas `.bib`) o `epub-builder`. | Mostrar diagnóstico legible en el Popover sin afectar los archivos fuente. | Etapa 5 | PLANIFICADO |
| `SidecarUnavailable` | `EXPORT_SIDECAR_MISSING` | Binario auxiliar **Pandoc** ausente o bloqueado al exportar `.docx`/`.rtf`. | Indicar qué formato requiere el sidecar y ofrecer alternativas nativas (`PDF`/`EPUB`/`HTML`). | Etapa 5 | PLANIFICADO |
| `DictionaryUnavailable` | `SPELL_DICT_MISSING` | Idioma solicitado sin diccionario Hunspell compatible (p. ej. restricción GPL). | Notificar discretamente en el selector de idioma de ortografía. | Etapa 6 | PLANIFICADO |
| `ImportFormatUnsupported` | `IMPORT_UNSUPPORTED` | Archivo o carpeta NEO dañada o de formato no soportado. | Informar sin crear carpeta destino parcial ni tocar el origen. | Etapa 6 | PLANIFICADO |
| `KeyringUnavailable` | `SECURITY_KEYRING_ERROR` | Fallo al acceder al llavero seguro del sistema operativo. | Degradar sin escribir secretos jamás dentro de la carpeta de biblioteca. | Etapa 6 | PLANIFICADO |
| `Internal` | `INTERNAL_UNEXPECTED` | Error inesperado capturado en tarea `spawn_blocking` (join error, etc.). | Registrar traza completa en log local y mostrar aviso recuperable. | Etapa 0 | ACTIVO |

---

## 3. Reglas de Mantenimiento

- Ningún comando IPC puede introducir una variante nueva sin actualizar esta tabla en la **misma tarea** (Checklist Fase 6.4).
- Los errores que impidan guardar texto (`AtomicWriteFailed`, `PermissionDenied`, `CloudPlaceholder`) **siempre** deben mantener `recoverable: true` y obligar al frontend a conservar el estado *dirty* para reintento seguro.
