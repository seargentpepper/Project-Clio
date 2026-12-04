# Guion de Prueba Manual — Checkpoint de UI #1 (Cierre de Bloque I)

> **Versión objetivo:** `v1.1.0-beta.1` (Etapas 7, 8 y 9 cerradas)  
> **Objetivo:** Validar en la aplicación real en Windows que la experiencia base es estable, rápida, predecible, multisesión, libre de Spanglish y completamente operable con ratón y teclado antes de iniciar el **Bloque II (Etapa 10)**.  
> **Duración estimada:** 20–30 minutos.

---

## Prerrequisitos de Ejecución

1. **Arranque de la aplicación compilada o en desarrollo:**
   - Modo desarrollo Tauri: `npm run tauri dev` (desde la raíz del repositorio `Project-Clio/`).
   - O binario compilado de escritorio en `src-tauri/target/release/`.
2. **Carpetas de prueba sugeridas en disco:**
   - `stitch_ui_clone_app/stitch_ui_clone_app/ulysses_mobile_ui_principal/Scrivener` (para validar conteo `42/66`, subcarpetas e insignias de origen).
   - Un segundo directorio de notas o borradores (para validar sesión multi-directorio simultánea).
   - Carpeta `Downloads` del usuario (o carpeta heterogénea con binarios/imágenes/PDFs para validar RAM acotada y árbol colapsado).
3. **Herramienta auxiliar:** Tener abierto el *Administrador de Tareas* de Windows en la pestaña *Rendimiento / Detalles* para observar el consumo de RAM de Clio durante el Bloque 4.

---

## Bloque 1 — Barra Superior, Ventana y Clic Único (`REQ-701`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1.1 | Hacer **1 solo clic** en los botones de alternar paneles (`Biblioteca`, `Lista de hojas`, `Modo concentración`, `Inspector`), `Estantería`, `Paleta` y `Exportación rápida`, pulsando directamente sobre el ícono SVG. | Cada botón ejecuta su acción al **primer clic**, sin arrastrar ni maximizar la ventana accidentalmente. | `REQ-701` | | |
| 1.2 | Hacer clic en los botones de ventana (minimizar, maximizar/restaurar, cerrar) y doble clic en la zona libre central de la barra de título. | Los botones operan al primer clic; solo el doble clic en la superficie libre alterna el maximizado. | `REQ-701` | | |

---

## Bloque 2 — Barra de Menús Homologada en Segunda Franja (`REQ-901`, `REQ-902`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2.1 | Observar la parte superior debajo de la barra de título. | Aparece una segunda franja delgada con **Archivo, Edición, Marcado, Visualización, Proyecto y Ayuda**, sin truncar etiquetas ni colisionar con los controles de ventana. | `REQ-901` | | |
| 2.2 | Hacer clic en **Archivo** y luego navegar con `←` / `→` entre las 6 categorías, `↑` / `↓` dentro del menú y cerrar con `Escape`. | Toda la barra de menús responde con ratón y teclado sin errores ni bloqueos. | `REQ-901` | | |
| 2.3 | Sin ninguna hoja abierta, abrir **Edición** y **Marcado**. | Las opciones que requieren una hoja editable (`Deshacer`, `Encabezados`, `Negrita`, `Guardar versión`) aparecen visualmente deshabilitadas sin producir errores. | `REQ-901` | | |
| 2.4 | Comparar los atajos mostrados a la derecha en los menús (p. ej. `Ctrl+6`, `Ctrl+K`, `Ctrl+,`, `F1`) con los tooltips de la barra superior y la paleta rápida. | Cero discrepancias entre atajos mostrados y su comportamiento real al pulsarlos. | `REQ-902` | | |

---

## Bloque 3 — Estantería a la Izquierda y Sesión Multi-Directorio Temporal (`REQ-801`–`REQ-808`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 3.1 | Abrir la **Estantería** desde el botón izquierdo de la barra superior (o desde la barra lateral izquierda). | El acceso está en el **lado izquierdo** y el diálogo muestra texto explicativo claro diferenciando **En esta sesión** y **Recientes**. | `REQ-801`, `REQ-802` | | |
| 3.2 | Añadir `Scrivener` a la sesión y luego usar **Añadir carpeta a esta sesión…** para integrar un segundo directorio simultáneamente. | Ambas carpetas coexisten en paralelo en el panel izquierdo como raíces independientes sin cerrar la anterior. | `REQ-803` | | |
| 3.3 | Seleccionar **Todas las hojas** y verificar si hay archivos con el mismo nombre en ambas raíces o en subcarpetas. | Se muestran insignias de origen `<Raíz>` / `<Raíz / subcarpeta>` y editar un archivo no sobrescribe al homónimo de la otra raíz. | `REQ-808` | | |
| 3.4 | Editar una hoja en uno de los directorios y pulsar **Soltar de la sesión** en esa raíz; revisar el archivo `.md` y su cabecera YAML en el disco. | La carpeta desaparece de la barra izquierda, la otra sigue activa y los cambios + YAML quedan intactos en disco (sin prefijos de sesión). | `REQ-805`, `REQ-806` | | |
| 3.5 | Cerrar la app por completo y volver a abrirla. | Inicia **siempre limpia** por privacidad (ningún directorio montado automáticamente), pero los accesos recientes siguen listos en Estantería (y **Quitar del historial** no borra archivos del disco). | `REQ-804`, `REQ-807` | | |

---

## Bloque 4 — RAM Segura, Carpetas Grandes y Alcance de Subcarpetas (`REQ-704`–`REQ-708`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 4.1 | Añadir a la sesión la carpeta `Downloads` (u otra carpeta heterogénea con binarios/multimedia) observando el Administrador de Tareas. | La app no se congela, el árbol inicia colapsado, oculta carpetas vacías si el filtro está activo y la RAM permanece acotada (sin comprimir multimedia). | `REQ-704`, `REQ-705`, `REQ-706` | | |
| 4.2 | Añadir `Scrivener` y revisar las carpetas padre e hijas. | Los contadores muestran `directas / totales`; por defecto se listan solo las directas y al hacer clic en un hijo o activar **Incluir subcarpetas** aparecen las 42 / 66 hojas reales con insignia de origen. | `REQ-707`, `REQ-708` | | |

---

## Bloque 5 — Exportación Real y Previsualización Multiformato (`REQ-702`, `REQ-703`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 5.1 | Abrir una hoja o carpeta y pulsar `Ctrl+6` (o **Archivo → Exportación rápida**). Recorrer **PDF → DOCX → EPUB → HTML → RTF → Markdown limpio → Texto plano**. | Todos los formatos generan previsualización real sin quedarse atascados en *«Generando vista previa…»*; **Markdown limpio** explica que elimina YAML y comentarios `%%...%%`. | `REQ-702`, `REQ-703` | | |
| 5.2 | Guardar un archivo exportado en disco (p. ej. PDF o DOCX) y abrirlo con el visor externo del sistema. | El archivo se escribe de forma atómica y abre correctamente. | `REQ-702` | | |

---

## Bloque 6 — Preferencias `Ctrl+,` y Reactividad de Idioma (`REQ-903`, `REQ-905`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 6.1 | Pulsar `Ctrl+,` (o **Archivo → Preferencias…**). Navegar las 4 pestañas con `←` / `→`. | El modal abre de inmediato (`< 100 ms`) y permite recorrer *General e idioma*, *Apariencia y tipografía*, *Editor* y *Respaldos y carpetas* con teclado. | `REQ-903` | | |
| 6.2 | En *General e idioma*, cambiar entre **English** y **Español** con la barra lateral, lista, tablero e inspector abiertos. | Toda la interfaz (menús, paneles, contadores, botones) cambia de idioma al instante sin reiniciar. | `REQ-903`, `REQ-905` | | |
| 6.3 | Probar cambio de tema (*Claro / Papel / Noche*) y zoom; reiniciar la app y abrir `Ctrl+,`. | Los ajustes de idioma, tema y zoom persisten tras reiniciar. | `REQ-903` | | |

---

## Bloque 7 — Cero Spanglish y Terminología Natural (`REQ-904`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 7.1 | Con idioma en **Español**, recorrer Barra de menús, Estantería, Barra lateral, Lista de hojas, Tablero de tarjetas, Vista continua, Inspector, Exportación y Preferencias. | `0` textos en inglés no solicitado, `0` menciones a `NEO` como nombre de app y `0` jerga opaca (*Corkboard*, *Glue*, *Darlings*, *Snapshots*); aparecen **Tablero de tarjetas**, **Vista continua**, **Recortes guardados**, **Versiones guardadas**. | `REQ-904` | | |

---

## Bloque 8 — Paleta Guiada `Ctrl+K` / `Ctrl+O` (`REQ-906`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 8.1 | Pulsar `Ctrl+K` y recorrer los comandos disponibles. | Cada comando tiene título natural y una descripción breve clara de lo que hace o a dónde lleva. | `REQ-906` | | |
| 8.2 | Escribir el título parcial de una hoja indexada y pulsar `Enter`; luego pulsar `Ctrl+O`. | `Ctrl+K` salta directo a la hoja seleccionada; `Ctrl+O` abre la paleta enfocada en hojas y carpetas. | `REQ-906` | | |
| 8.3 | Escribir un texto inexistente (p. ej. `zzz_no_existe`). | Aparece un estado vacío claro con botones para **Limpiar búsqueda** y **Abrir referencia rápida (`F1`)**. | `REQ-906` | | |

---

## Bloque 9 — Referencia Rápida `F1` y Acerca de Clio (`REQ-907`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 9.1 | Escribir en una hoja activa, pulsar `F1`, filtrar por `%%` y cerrar con `Escape`. | Se abre la guía de sintaxis Markdown y atajos vigentes en el idioma activo; al cerrar con `Escape`, el cursor vuelve exactamente al editor sin perder selección ni scroll. | `REQ-907` | | |
| 9.2 | Abrir **Ayuda → Acerca de Clio**. | Muestra la identidad de **Clio** (`v1.1.0-beta.1`) sin referencias de marca a otro software. | `REQ-904`, `REQ-907` | | |

---

## Bloque 10 — Edición y Marcado desde la Barra de Menús (`REQ-901`)

| # | Acción | Resultado esperado | Requisito | ✅ / ❌ | Notas |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 10.1 | Con el cursor en una hoja editable, probar **Marcado → Encabezado 2**, **Negrita**, **Lista de tareas** e **Insertar comentario privado (`%%...%%`)**. | El formato Markdown se inserta correctamente alrededor de la selección o línea actual. | `REQ-901` | | |
| 10.2 | Probar **Edición → Deshacer**, **Rehacer**, **Buscar en la hoja…** y **Pegar sin formato**. | Todas las acciones operan sobre el editor activo sin errores. | `REQ-901` | | |

---

## Registro de Hallazgos (llenar durante la sesión manual)

| ID | Bloque / # | Severidad (`Crítico` / `Alto` / `Medio` / `Bajo`) | Pasos para reproducir | Resultado esperado vs. observado | Captura / Evidencia |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `UI1-01` | | | | | |
| `UI1-02` | | | | | |

---

## Criterio de Salida del Checkpoint #1

- Todos los bloques `1`–`10` marcados en ✅, **o bien** cualquier hallazgo registrado con ID `UI1-NN` en [`docs/debt-register.md`](../debt-register.md) (y corregido si es `Crítico` o `Alto`) antes de comenzar la implementación (Fase 6) de la **Etapa 10**.
