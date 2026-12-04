# Especificación — Etapa 9: Barra de Menús Homologada, Preferencias (`Ctrl+,`), Cero Spanglish y Paleta Guiada

> **Estado:** ✅ Aprobada (Fase 3 completada — 0 `[NEEDS CLARIFICATION]`).
> **Regla Fase 2–3:** Solo comportamiento observable, valor y requisitos en sintaxis **EARS**. **Prohibido** incluir nombres de archivos de código fuente, clases, librerías o estructura interna de módulos.
> **Brechas cubiertas:** `GAP-03`, `GAP-04`, `GAP-05` *(capacidades compatibles con el motor actual)* ([`audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md)).

---

## 1. Contexto, Valor y Exclusiones

- **Problema que resuelve:** Sin una barra de menús visible, el usuario no descubre qué puede hacer el software ni qué atajos de teclado usar; la interfaz mezcla inglés y español (*Spanglish*) en 151 textos; el menú de `Ctrl+K` muestra términos técnicos sin explicación; y no existe una ventana de Preferencias para cambiar entre los 19 idiomas o ajustar el comportamiento general.
- **Actores:** Escritor en escritorio (`>= 1024px`) que navega con ratón o teclado, configura su idioma/entorno y ejecuta comandos de edición, formato y proyecto.
- **Exclusiones explícitas (fuera de alcance en Etapa 9):**
  - Menú contextual y secuenciación del Tablero de tarjetas (pertenecen a la **Etapa 10**).
  - Capacidades aún inexistentes en el motor (Búsqueda/Reemplazo global Regex, Fusión *Merge*, Plantillas, `incluir_en_compilacion`, Vista *Outliner*, Modo Poesía y Múltiples pestañas/ventanas — **Etapas 11 y 12**). Para mantener coherencia, cualquier ítem futuro listado en documentación no aparecerá como botón roto ni habilitado falsamente en Etapa 9.

---

## 2. Historias de Usuario

- **HU-901:** Como escritor, quiero una barra de menús clara (*Archivo, Edición, Marcado, Visualización, Proyecto, Ayuda*) con atajos estándar visibles, para descubrir y usar todas las capacidades del estudio sin memorizar comandos ocultos.
- **HU-902:** Como usuario multilingüe, quiero una ventana modal de Preferencias accesible desde el menú y con `Ctrl+,`, para cambiar de idioma, tema, tipografía, política de respaldos y comportamiento de sesión en un lugar familiar y predecible.
- **HU-903:** Como usuario hispanohablante (o de cualquiera de los 19 idiomas), quiero toda la interfaz 100 % consistente en mi idioma sin Spanglish ni referencias heredadas a otro software, para sentir un producto terminado.
- **HU-904:** Como usuario que presiona `Ctrl+K`, quiero ver una paleta guiada que explique brevemente cada acción en lenguaje humano y me permita saltar directamente a cualquier hoja o carpeta por su título o etiqueta.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-901` — Barra de menús homologada en segunda franja dedicada
- **Requisito EARS:** WHEN el usuario interactúa con la aplicación en escritorio THEN el sistema SHALL mostrar una segunda franja delgada dedicada debajo de la barra de título con las seis categorías **Archivo**, **Edición**, **Marcado**, **Visualización**, **Proyecto** y **Ayuda**, exponiendo las funciones activas del estudio con su atajo de teclado alineado a la derecha y espacio libre para crecimiento futuro.
- **Escenario principal:** Dado el usuario en el editor en cualquier idioma (incluidos idiomas con palabras largas), cuando observa la parte superior, entonces la barra de título permanece limpia y debajo reside la franja de menús completa con todas las operaciones reales (Nueva hoja, Nueva carpeta, Estantería, Añadir carpeta a la sesión, Soltar carpeta activa, Abrir rápidamente, Guardar, Guardar versión, Exportación rápida, Importar, Respaldar, Preferencias; Deshacer/Rehacer, Pegar sin formato, Buscar en hoja, Dividir hoja, Enviar a Recortes guardados, Ortografía; Encabezados H1–H6, Negrita, Cursiva, Resaltado, Tachado, Listas, Insertar enlace/imagen/nota al pie/comentario/tabla/cita/código/separador; Paneles `Ctrl+1..4`, Editor/Vista continua/Tablero de tarjetas/Vista dividida, Enfoque, Máquina de escribir, Tema, Zoom; Objetivos, Filtros, Recortes guardados; Referencia rápida y Acerca de Clio).
- **Caso límite / error:** IF una acción del menú requiere una hoja o carpeta activa editable y no hay ninguna disponible o está en solo lectura THEN el sistema SHALL mostrar dicho ítem deshabilitado visualmente en el menú sin producir errores ni respuestas mudas.
- **Criterio de aceptación (AC-901):** La barra de menús en segunda franja no colisiona con los controles de ventana ni trunca etiquetas, y los 6 menús top-level operan con un solo clic, flechas (`←`/`→`/`↑`/`↓`), `Enter` y `Escape`.

### `REQ-902` — Homologación de atajos de teclado entre Barra de Menús, Paleta y Editor
- **Requisito EARS:** WHEN una acción posee un atajo de teclado en la barra de menús THEN el sistema SHALL mostrar exactamente el mismo atajo en la paleta rápida, en los tooltips de botones y en la hoja de referencia rápida (`F1`), respetando la plataforma (`Ctrl` en Windows/Linux, `Cmd` en macOS).
- **Escenario principal:** Dado un usuario en Windows que lee `Ctrl+6` junto a «Exportación rápida…» en el menú Archivo y en la paleta rápida, cuando presiona `Ctrl+6`, entonces se abre la ventana de Exportación rápida.
- **Caso límite / error:** WHEN el foco de teclado está dentro del área de escritura THEN el sistema SHALL evitar conflictos entre atajos globales de menú/paneles y comandos de edición del sistema operativo (copiar, pegar, deshacer, rehacer, seleccionar todo).
- **Criterio de aceptación (AC-902):** Cero discrepancias entre los atajos mostrados en la barra de menús, paleta de comandos, tooltips y hoja de referencia rápida, verificadas por prueba automatizada.

### `REQ-903` — Ventana modal de Preferencias (`Ctrl+,`)
- **Requisito EARS:** WHEN el usuario activa **Preferencias…** desde el menú o presiona `Ctrl+,` (Windows/Linux) / `Cmd+,` (macOS) THEN el sistema SHALL abrir una ventana modal organizada por pestañas que permita configurar al instante idioma de interfaz, tema visual, ancho de página, modo máquina de escribir, modo enfoque, tipografía inteligente, modo Vim, zoom, política de respaldos, carpetas y comportamiento de inicio de sesión temporal.
- **Escenario principal:** Dado el usuario en Preferencias → pestaña *General e Idioma*, cuando selecciona «Español» o «English» en el selector desplegable, entonces toda la interfaz se actualiza de forma inmediata y la preferencia persiste tras reiniciar la aplicación.
- **Caso límite / error:** IF el guardado de preferencias en disco falla por permisos THEN el sistema SHALL conservar el cambio en la sesión actual y mostrar un aviso no bloqueante explicando el problema de escritura.
- **Criterio de aceptación (AC-903):** La ventana de Preferencias se abre en `< 100 ms`, permite navegar sus pestañas con teclado, guarda los cambios de forma atómica y refleja el cambio de idioma en toda la aplicación sin recargar la ventana.

### `REQ-904` — Cobertura 100 % de traducción, términos naturales y cero Spanglish
- **Requisito EARS:** WHEN el idioma activo de interfaz es cualquiera de los idiomas soportados (con cobertura integral garantizada en Español e Inglés) THEN el sistema SHALL traducir el 100 % de las etiquetas, botones, encabezados, estados, placeholders y mensajes de error visibles en pantalla utilizando términos naturales y autoexplicativos sin jerga opaca (*Corkboard*, *Glue*, *Darlings*, *Snapshots*, *Scrivenings*) ni referencias legadas a «NEO» como nombre de la app.
- **Escenario principal:** Dado el idioma configurado en Español, cuando el usuario recorre la barra lateral, estantería, lista de hojas, editor, inspector, tablero de tarjetas, paleta `Ctrl+K`, preferencias y modal de exportación, entonces lee términos naturales comprensibles (como **Tablero de tarjetas**, **Vista continua**, **Recortes guardados**, **Versiones guardadas**, **Vista dividida**, **Estantería de proyectos**) y no aparece ningún texto en inglés no solicitado.
- **Caso límite / error:** IF una clave de traducción aún no existe en uno de los 17 idiomas secundarios THEN el sistema SHALL aplicar la cadena de respaldo (`variante regional → idioma base → inglés` usando también términos naturales en inglés como *Card Board*, *Continuous View*, *Saved Clippings*, *Saved Versions*, *Split View*) sin mostrar claves técnicas rotas.
- **Criterio de aceptación (AC-904):** Una auditoría automatizada de cobertura `i18n` sobre todos los textos visibles de la interfaz pasa con **0 claves faltantes en Español e Inglés**, **0 cadenas legadas «About NEO» / «Quit NEO»** y **0 ocurrencias visibles de jerga opaca «Glue» / «Darlings» / «Corkboard»**.

### `REQ-905` — Reactividad inmediata ante cambio de idioma
- **Requisito EARS:** WHEN el usuario cambia el idioma activo desde Preferencias THEN el sistema SHALL re-renderizar todos los paneles, modales abiertos, contadores formateados y barras de menú con el nuevo idioma en la misma sesión sin requerir reinicio.
- **Escenario principal:** Dado el usuario con el Inspector abierto y el Tablero de tarjetas visible, cuando cambia de Inglés a Español, entonces encabezados, estados, unidades de palabras y fechas se actualizan inmediatamente.
- **Caso límite / error:** WHEN cambia el idioma y el usuario escribe en el editor con tipografía inteligente activada THEN el sistema SHALL adaptar automáticamente las comillas tipográficas al idioma recién seleccionado.
- **Criterio de aceptación (AC-905):** El cambio de idioma actualiza instantáneamente el 100 % de los componentes montados en pantalla y formatos numéricos en pruebas automatizadas.

### `REQ-906` — Paleta rápida (`Ctrl+K`) guiada y con búsqueda de documentos
- **Requisito EARS:** WHEN el usuario abre la paleta rápida (`Ctrl+K`) THEN el sistema SHALL mostrar cada comando con un título natural en el idioma activo y una breve descripción de lo que hace o a dónde lleva, además de permitir buscar y abrir hojas o carpetas de los directorios en sesión por título o etiqueta.
- **Escenario principal:** Dado el usuario explorando las funciones disponibles, cuando abre `Ctrl+K`, entonces cada ítem muestra lenguaje claro y autoexplicativo (ej. *«Vista continua — Une varias hojas de la carpeta en un solo flujo editable sin fusionar archivos»* y *«Guardar en Recortes — Guarda el texto seleccionado aparte en tu bandeja de recortes sin perderlo»*) y al escribir el nombre de una hoja puede saltar directamente a ella.
- **Caso límite / error:** IF el término buscado no coincide con ningún comando ni hoja THEN el sistema SHALL mostrar un estado vacío claro con sugerencia para limpiar la búsqueda o abrir la referencia rápida de atajos.
- **Criterio de aceptación (AC-906):** Todo comando en `Ctrl+K` posee título localizado con términos naturales y descripción breve comprensible, y escribir el título parcial de cualquier hoja indexada permite abrirla con `Enter`.

### `REQ-907` — Referencia rápida de atajos y sintaxis (`F1` / Ayuda)
- **Requisito EARS:** WHEN el usuario selecciona **Referencia rápida de atajos y sintaxis** en el menú Ayuda o presiona `F1` THEN el sistema SHALL abrir un modal consultable con la tabla de sintaxis Markdown soportada y los atajos vigentes de la aplicación.
- **Escenario principal:** Dado un escritor nuevo que quiere recordar cómo insertar comentarios privados `%%...%%`, notas al pie o dividir una hoja, cuando pulsa `F1`, entonces consulta la guía interactiva y la cierra con `Escape` volviendo exactamente al cursor donde escribía.
- **Caso límite / error:** WHEN se cierra la guía rápida THEN el sistema SHALL devolver el foco al editor activo sin alterar la selección ni el desplazamiento del texto.
- **Criterio de aceptación (AC-907):** El modal de ayuda muestra todas las categorías de sintaxis y atajos actuales en el idioma activo y restaura el foco al cerrarse.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Accesibilidad:** Todos los menús desplegables, la ventana de Preferencias, la paleta `Ctrl+K` y la guía `F1` deben ser 100 % operables solo con teclado y contar con roles ARIA válidos.
- **Consistencia visual:** Los menús y modales mantienen la estética sobria de la aplicación en los 3 temas (*Claro*, *Papel*, *Noche*) sin saturar la altura útil de escritura.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

> **Gate Fase 3:** Sin deuda bloqueante.

- *(vacío — todas las aclaraciones resueltas por el humano el 2026-12-03: barra de menús en segunda franja dedicada para soportar crecimiento futuro; eliminación de jerga propia en favor de términos naturales y autoexplicativos en todos los idiomas)*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A y B de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los `REQ-*` usan EARS válido con un único `SHALL` testeable.
- [x] Cero detalles de implementación en este documento.
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada `REQ-*` tiene al menos un escenario y un criterio de aceptación medible.
- [x] Sonda de *grounding* sobre el repositorio ejecutada e incorporada.
