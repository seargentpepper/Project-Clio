# Especificación — Etapa 10: Tablero de Tarjetas Accionable, Menú Contextual y Secuenciación sin Arrastre

> **Estado:** ✅ Aprobada (Fase 3 completada — 0 `[NEEDS CLARIFICATION]`).
> **Regla Fase 2–3:** Solo comportamiento observable, valor y requisitos en sintaxis **EARS**. **Prohibido** incluir nombres de archivos de código fuente, clases, librerías o estructura interna de módulos.
> **Brecha cubierta:** `GAP-06` ([`audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md)).

---

## 1. Contexto, Valor y Exclusiones

- **Problema que resuelve:** Actualmente el Tablero de tarjetas (*Corkboard*) solo permite arrastrar tarjetas (y únicamente cuando la carpeta ya está en orden manual), expone el menú contextual genérico del navegador al hacer clic derecho (*Atrás, Actualizar, Guardar como, Imprimir*), no ofrece botones de acción ni secuenciación por menú o teclado, y no permite crear/duplicar/mover/cambiar estado o actuar en lote sobre múltiples tarjetas directamente desde el tablero.
- **Actores:** Escritor o editor que planifica, estructura y reordena escenas o capítulos visualmente sobre el Tablero de tarjetas.
- **Exclusiones explícitas (fuera de alcance en Etapa 10):**
  - Búsqueda/reemplazo global Regex, Fusión (*Merge*), Plantillas y Vista de Esquema tabular (*Outliner*) (pertenecen a las **Etapas 11 y 12**).
  - Tablero en modo cuadrícula libre 2D con coordenadas X/Y arbitrarias (se mantiene la secuenciación lineal ordenada en cuadrícula responsiva).

---

## 2. Historias de Usuario

- **HU-1001:** Como escritor, quiero hacer clic derecho (o abrir un menú `⋯`) sobre cualquier tarjeta del tablero para abrirla, duplicarla, cambiar su estado, moverla de carpeta o enviarla a la papelera, sin que aparezca el menú del navegador.
- **HU-1002:** Como escritor con muchas escenas, quiero secuenciar tarjetas desde el menú o con atajos de teclado (mover al inicio, antes, después, al final, o crear tarjeta justo después) sin depender exclusivamente de arrastrar con el ratón.
- **HU-1003:** Como escritor cuya carpeta está ordenada por fecha o título, quiero ver y cambiar el orden del tablero directamente desde su cabecera (y fijar el orden actual como manual en un clic) sin tener que salir al panel de lista.
- **HU-1004:** Como escritor que reorganiza varias escenas a la vez, quiero seleccionar múltiples tarjetas en el tablero y cambiar su estado, moverlas o exportarlas en lote.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-1001` — Supresión del menú genérico del navegador en interfaz de escritorio
- **Requisito EARS:** WHEN el usuario realiza clic derecho sobre tarjetas o áreas no editables de texto del Tablero de tarjetas y paneles de la interfaz THEN el sistema SHALL suprimir el menú contextual genérico del navegador (*Atrás, Actualizar, Imprimir, Inspeccionar*) y presentar únicamente menús propios de la aplicación.
- **Escenario principal:** Dado el usuario en el Tablero de tarjetas, cuando hace clic derecho sobre una tarjeta, entonces aparece el menú contextual de Clio para esa tarjeta.
- **Caso límite / error:** WHEN el usuario hace clic derecho dentro de un campo de texto editable (sinopsis, búsqueda o lienzo de escritura) THEN el sistema SHALL conservar las operaciones de texto esperadas (cortar, copiar, pegar, sugerencias ortográficas si aplica) sin mostrar opciones ajenas de navegación web.
- **Criterio de aceptación (AC-1001):** Hacer clic derecho en cualquier parte de una tarjeta del tablero nunca abre el menú nativo del navegador.

### `REQ-1002` — Menú contextual completo y botón de acciones (`⋯`) en cada tarjeta
- **Requisito EARS:** WHEN el usuario realiza clic derecho sobre una tarjeta del tablero o presiona su botón de acciones `⋯` THEN el sistema SHALL mostrar un menú estructurado con las acciones: **Abrir en editor**, **Abrir en vista dividida**, **Nueva tarjeta después de esta**, **Duplicar hoja**, **Secuenciar ▸**, **Mover a carpeta ▸**, **Estado ▸**, **Renombrar**, **Guardar versión**, **Exportar esta hoja…** y **Mover a la papelera**.
- **Escenario principal:** Dado una tarjeta seleccionada en el tablero, cuando el usuario abre su menú contextual y elige **Estado ▸ Revisión**, entonces la cabecera de metadatos y la cinta superior de color de la tarjeta cambian inmediatamente al color de *Revisión* y persisten en el archivo `.md`.
- **Caso límite / error:** IF la tarjeta corresponde a un archivo remoto no descargado de la nube o con cabecera YAML dañada THEN el sistema SHALL deshabilitar las acciones de edición de metadatos/duplicación mostrando el motivo en tooltip, manteniendo habilitado abrir o mover a papelera según seguridad.
- **Criterio de aceptación (AC-1002):** Cada acción del menú contextual y del botón `⋯` es operable con ratón y teclado, ejecuta el cambio real sobre disco y actualiza la tarjeta en el tablero sin recargar la vista.

### `REQ-1003` — Secuenciación sin arrastre y creación/duplicación posicional
- **Requisito EARS:** WHEN el usuario selecciona **Secuenciar ▸** (*Mover al inicio*, *Mover antes*, *Mover después*, *Mover al final*), presiona `Alt+Flecha` sobre una tarjeta enfocada o elige **Nueva tarjeta después de esta** / **Duplicar hoja** THEN el sistema SHALL actualizar inmediatamente el orden manual de la carpeta y reflejar la nueva posición tanto en el Tablero de tarjetas como en la Lista de hojas.
- **Escenario principal:** Dado el tablero con 10 escenas ordenadas manualmente, cuando el usuario abre el menú de la tarjeta 8 y pulsa *Mover al inicio*, o usa *Nueva tarjeta después de esta*, entonces la posición queda persistida en el manifiesto de orden de la carpeta y sobrevive al reabrir el proyecto.
- **Caso límite / error:** IF el usuario intenta secuenciar tarjetas mientras la carpeta está en un orden automático (p. ej. alfabético o por fecha) THEN el sistema SHALL ofrecer directamente en el mismo flujo la opción de **«Fijar orden actual como manual y aplicar»** en un solo clic en lugar de bloquear la acción con un aviso pasajero.
- **Criterio de aceptación (AC-1003):** Las operaciones de secuenciación, creación posicional y duplicación persisten en disco y sincronizan el orden exacto en Lista de hojas y Vista continua.

### `REQ-1004` — Mover a carpeta desde submenú sin arrastrar
- **Requisito EARS:** WHEN el usuario elige **Mover a carpeta ▸** en el menú contextual de una tarjeta y selecciona una carpeta destino del proyecto THEN el sistema SHALL mover el archivo `.md` a la carpeta destino de forma segura (renombrando automáticamente si hay colisión de nombre) y actualizar el tablero.
- **Escenario principal:** Dado un usuario que quiere mover una escena de `Borradores` a `Descartes` o a `Capítulo 2`, cuando elige la carpeta destino desde el submenú, entonces el archivo se mueve sin pérdida de datos y el contador de ambas carpetas se actualiza.
- **Caso límite / error:** IF la hoja móvil es la actualmente abierta en el editor con cambios sin guardar THEN el sistema SHALL guardar dichos cambios antes de mover el archivo y actualizar la ruta activa sin perder el texto.
- **Criterio de aceptación (AC-1004):** Mover una tarjeta mediante el submenú traslada el archivo en disco sin sobrescribir archivos homónimos y mantiene el contenido íntegro.

### `REQ-1005` — Barra de herramientas integrada del Tablero de tarjetas
- **Requisito EARS:** WHEN el usuario visualiza el Tablero de tarjetas THEN el sistema SHALL mostrar en la cabecera del tablero un botón **+ Nueva tarjeta**, el selector de criterio de orden (*Manual, Título A–Z/Z–A, Modificación reciente, Conteo de palabras*), el botón **Fijar orden actual como manual** (cuando aplique) y el conmutador de alcance (*Incluir subcarpetas*).
- **Escenario principal:** Dado un usuario trabajando con el panel izquierdo oculto en el Tablero de tarjetas, cuando desea crear una escena o cambiar el orden de las tarjetas, entonces realiza ambas acciones directamente desde la cabecera del tablero sin abrir otros paneles.
- **Caso límite / error:** IF la vista actual corresponde a un Filtro Inteligente o «Todas las hojas» THEN el sistema SHALL deshabilitar el reordenamiento manual entre carpetas distintas mostrando una etiqueta explicativa breve, mientras mantiene habilitados estado, abrir, renombrar, exportar y mover a carpeta.
- **Criterio de aceptación (AC-1005):** Todas las operaciones de creación, ordenación y conmutación de alcance del tablero funcionan con la barra lateral y la lista de hojas cerradas.

### `REQ-1006` — Renombrado rápido y edición de sinopsis segura en el Tablero de tarjetas
- **Requisito EARS:** WHEN el usuario pulsa `F2` sobre una tarjeta enfocada o elige **Renombrar** en el menú contextual THEN el sistema SHALL habilitar la edición en línea del título de la tarjeta validando colisiones y caracteres prohibidos sin alterar el contenido del manuscrito.
- **Escenario principal:** Dado una tarjeta con título `Escena borrador`, cuando el usuario presiona `F2`, escribe `Escena del puerto` y pulsa `Enter`, entonces el archivo y el título se actualizan conservando su posición en la secuencia de la carpeta.
- **Caso límite / error:** IF el nombre nuevo ya existe en la misma carpeta o está vacío THEN el sistema SHALL cancelar el renombrado mostrando un aviso claro y manteniendo el nombre original intacto.
- **Criterio de aceptación (AC-1006):** Renombrar desde el tablero conserva la posición exacta de la tarjeta en el orden de la carpeta y rechaza colisiones sin pérdida de datos.

### `REQ-1007` — Selección múltiple y acciones en lote en el Tablero de tarjetas
- **Requisito EARS:** WHEN el usuario selecciona múltiples tarjetas en el Tablero de tarjetas mediante `Ctrl+clic` o `Shift+clic` y ejecuta una acción del menú contextual o de la barra de selección THEN el sistema SHALL aplicar dicha operación (cambiar estado, mover a carpeta destino, abrir en Vista continua, exportar selección o mover a la papelera) de forma segura sobre todas las tarjetas seleccionadas.
- **Escenario principal:** Dado un tablero con 12 escenas, cuando el usuario selecciona 4 tarjetas con `Ctrl+clic` o `Shift+clic` y elige **Estado ▸ Final** o **Mover a carpeta ▸ Capítulo 2**, entonces las 4 tarjetas se actualizan mostrando el conteo seleccionado y persistiendo en disco cada archivo afectado.
- **Caso límite / error:** IF alguna tarjeta dentro de la selección múltiple tiene cabecera YAML dañada o es un archivo remoto no descargado THEN el sistema SHALL omitir únicamente la tarjeta protegida en operaciones de metadatos e informar con claridad cuántas se aplicaron y cuántas se omitieron sin corromper ningún archivo.
- **Criterio de aceptación (AC-1007):** La selección múltiple (`Ctrl+clic` y `Shift+clic`) muestra indicador visual y barra/menú de lote, ejecutando cambios de estado, traslado a carpeta, apertura en Vista continua, exportación y envío a papelera sobre todo el subconjunto seleccionado.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Accesibilidad:** Toda tarjeta del tablero es enfocable por teclado (`Tab` / flechas), abre su menú de acciones con `Shift+F10` o tecla de menú contextual, y permite navegar las opciones con teclado.
- **Rendimiento:** Abrir el menú contextual o mover una tarjeta (individual o en lote de `20` tarjetas) en una carpeta de `100` tarjetas responde en `< 150 ms`.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

> **Gate Fase 3:** Sin deuda bloqueante.

- *(vacío — todas las aclaraciones resueltas por el humano el 2026-12-03: selección múltiple en lote incluida directamente en Etapa 10)*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A y B de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los `REQ-*` usan EARS válido con un único `SHALL` testeable.
- [x] Cero detalles de implementación en este documento.
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada `REQ-*` tiene al menos un escenario y un criterio de aceptación medible.
- [x] Sonda de *grounding* sobre el repositorio ejecutada e incorporada.
