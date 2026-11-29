# Constitución Técnica — Proyecto Clio

Este documento establece los **principios innegociables** que rigen cada especificación, plan técnico, tarea e implementación de **Clio**. Ninguna iteración puede violar una cláusula de esta constitución sin enmienda explícita aprobada por el humano.

---

## §1. Principios de Producto y Experiencia de Autor

1. **§1.1 Fórmula de identidad (94% Ulysses + 3% Scrivener + 3% Esencia NEO):** Toda funcionalidad nueva debe justificar su lugar dentro de esta fórmula. Se rechaza la inflación de menús, paneles redundantes o complejidad innecesaria.
2. **§1.2 Cero interrupciones durante la escritura:** Ningún aviso, modal inesperado, notificación o subrayado ortográfico automático puede interrumpir al autor a mitad de una frase. La corrección ortográfica solo corre bajo petición explícita y los controles se desvanecen al redactar.
3. **§1.3 Ninguna palabra escrita se pierde jamás:** Todo borrado de contenido del usuario debe tener mecanismo de recuperación (papelera del sistema operativo vía `trash`, bandeja *Darlings*, *Snapshots* o archivo gemelo de conflicto). Queda prohibida la política *last-write-wins* ante ediciones concurrentes desde otro dispositivo.
4. **§1.4 Separación entre redacción y diseño editorial:** El autor escribe en texto plano limpio; la presentación final (APA 7, novela impresa, EPUB, DOCX, HTML, RTF, TXT) depende exclusivamente de hojas de estilo intercambiables aplicadas en compilación.

---

## §2. Principios de Persistencia y Soberanía de Datos

1. **§2.1 Almacenamiento abierto 100% portable:** Las hojas del usuario son archivos Markdown estándar (`.md`) en carpetas normales del disco con cabeceras YAML discretas. Prohibido encerrar manuscritos en bases de datos propietarias o formatos opacos.
2. **§2.2 Caché siempre descartable:** Cualquier índice SQLite (`.clio-cache.sqlite`) o estructura en memoria es una caché derivada y reconstruible desde el disco; jamás es la fuente de verdad del contenido del usuario.
3. **§2.3 Escritura atómica durable:** Toda persistencia de archivos de usuario debe realizarse escribiendo a archivo temporal en el mismo volumen, sincronizando a disco (`sync_all`) y renombrando atómicamente. Prohibido truncar o sobrescribir archivos in-place.
4. **§2.4 Respeto absoluto a sincronización externa:** Nunca reescribir una hoja cuyo contenido no haya cambiado. Toda escritura propia registra su huella (*Write Fingerprint*) para evitar bucles con `notify` y conflictos con iCloud, OneDrive o Syncthing.
5. **§2.5 Aislamiento de secretos:** Credenciales, llaves API o preferencias locales del dispositivo jamás se escriben dentro de la carpeta de biblioteca del usuario; viven en configuración de aplicación o en el llavero cifrado del sistema operativo (`keyring`).
6. **§2.6 Cero marcado visual contaminante:** Decoraciones de interfaz (búsqueda, ortografía, foco, píldoras visuales) jamás se serializan dentro de los archivos `.md`.

---

## §3. Principios de Arquitectura (Tauri v2 + Rust + React 19 + CodeMirror 6)

1. **§3.1 Separación estricta Frontend / Backend y carpeta `clio/`:** Todo el código nuevo vive bajo `clio/` (`clio/src-tauri/` y `clio/src/`). El frontend web jamás accede al sistema de archivos por su cuenta; toda operación de disco, vigilancia, indexación, cifrado, ortografía y exportación reside en Rust y se expone exclusivamente por el puente IPC tipado autogenerado con `tauri-specta`.
2. **§3.2 Arranque asíncrono sin bloqueos:** Eliminación total de llamadas síncronas bloqueantes de inicio (`sendSync`) y prohibición de recorrer bibliotecas completas de forma bloqueante en el hilo principal.
3. **§3.3 Frontera declarativa vs imperativa y Estética Quiet Apple Craft:** **React 19** controla la estructura declarativa de paneles (`LibrarySidebar`, `SheetListPane`, `CorkboardView`, `InspectorDrawer`, `ExportPopover`, paleta `cmdk` y avisos `sonner`) siguiendo estrictamente `UI-Skills.md` (neutros tintados, bordes hairline 1 px, radios sobrios, contadores `tabular-nums` sin animaciones de odómetro, fuentes abiertas universales y controles de ventana a la derecha en Windows/Linux y semáforo exclusivo en macOS). **CodeMirror 6** gobierna imperativamente el lienzo de escritura sobre el cuerpo Markdown puro, con el bloque YAML aislado fuera del buffer editable. El alcance visual actual es exclusivamente **Desktop / Horizontal (`>= 1024px`)**.
4. **§3.4 Modo *Glue* sin fusión destructiva:** La edición continua de múltiples hojas se implementa mediante vistas coordinadas apiladas que preservan el historial `undo/redo` y el guardado atómico independiente por archivo `.md`.
5. **§3.5 Contratos públicos versionados:** Todo comando o evento IPC se declara previamente en [docs/contracts/ipc.md](contracts/ipc.md) y la propiedad de cada entidad de estado queda fijada en [docs/contracts/state.md](contracts/state.md).

---

## §4. Principios de Seguridad, Robustez y Calidad

1. **§4.1 Cero pánicos en frontera IPC:** Todo comando Rust devuelve `Result<T, AppError>` serializable según [docs/error-taxonomy.md](error-taxonomy.md). Prohibido `unwrap()`, `expect()` o `panic!()` en rutas de comandos.
2. **§4.2 Validación estricta de rutas:** Todo identificador de hoja, carpeta o archivo auxiliar se valida contra *path traversal* (rechazando `..`, separadores ilegales y bytes nulos) y se restringe estrictamente al directorio raíz autorizado del espacio de trabajo.
3. **§4.3 Disciplina SDD + TDD obligatoria:** Ningún código se escribe sin `spec.md` clarificado (EARS), `plan.md` con trazabilidad y `tasks.md` verificable. Cada tarea se ejecuta con ciclo `RED → GREEN → REFACTOR` con evidencia en el chat.
4. **§4.4 Deuda visible, nunca silenciosa:** Todo `TODO`, `FIXME`, atajo temporal o bloque `unsafe` autorizado se registra obligatoriamente en [docs/debt-register.md](debt-register.md) o [docs/unsafe-register.md](unsafe-register.md).

---

## §5. Principio de Retiro Progresivo de `neo/`

1. **§5.1 `neo/` es territorio de solo lectura hacia retiro:** Ninguna funcionalidad de Clio se implementa dentro de `neo/`.
2. **§5.2 Eliminación gobernada por gates:** Ningún archivo o carpeta de `neo/` se borra arbitrariamente; cada retiro sigue estrictamente el calendario y las condiciones de cierre de Fase 7 definidas en [docs/neo-retirement.md](neo-retirement.md).
3. **§5.3 Preservación legal de atribuciones:** Antes de eliminar `neo/LICENSE` y `neo/licenses/` en la etapa final, todas las licencias de activos efectivamente reutilizados (fuentes, diccionarios, traducciones e inspiración MIT de NEO) deben quedar consolidadas en el archivo de atribuciones de Clio.
