# Especificación — Etapa 8: Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal

> **Estado:** ✅ Aprobada (Fase 3 completada — 0 `[NEEDS CLARIFICATION]`).
> **Regla Fase 2–3:** Solo comportamiento observable, valor y requisitos en sintaxis **EARS**. **Prohibido** incluir nombres de archivos de código fuente, clases, librerías o estructura interna de módulos.
> **Brechas cubiertas:** `GAP-09`, `GAP-10` ([`audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md)).

---

## 1. Contexto, Valor y Exclusiones

- **Problema que resuelve:** Actualmente el acceso a la Estantería está ubicado a la derecha de la barra superior (lejos del panel lateral izquierdo donde el usuario administra sus carpetas), su redacción no explica con claridad qué hace esa zona, y la aplicación solo permite tener abierto un único directorio a la vez (reabriendo el último automáticamente sin modo de sesión temporal ni forma de añadir o soltar directorios de trabajo de forma individual).
- **Actores:** Escritor o investigador en escritorio (`>= 1024px`) que consulta y edita simultáneamente carpetas temporales de distintas ubicaciones sin mezclar sus archivos en disco.
- **Regla de persistencia confirmada:** Al trabajar sobre carpetas y archivos `.md`, se acepta y conserva el guardado de cabeceras YAML y metadatos junto a las carpetas y ficheros donde se haya trabajado, incluso después de soltar un directorio de la sesión.
- **Exclusiones explícitas (fuera de alcance en Etapa 8):**
  - Barra de menús completa, modal de Preferencias y cero Spanglish global (pertenecen a la **Etapa 9**; la propia Estantería y controles introducidos en Etapa 8 sí deberán usar textos claros y localizables desde el inicio).
  - Menú contextual y secuenciación del Tablero de tarjetas (pertenecen a la **Etapa 10**).
  - Múltiples ventanas nativas o pestañas del editor (pertenecen a la **Etapa 12**).

---

## 2. Historias de Usuario

- **HU-801:** Como escritor, quiero encontrar la Estantería en el lado izquierdo junto a mi barra lateral de carpetas y leer una explicación clara de lo que hace cada sección, para entender de inmediato cómo gestionar mis proyectos y carpetas recientes.
- **HU-802:** Como escritor o investigador, quiero integrar varios directorios de forma simultánea y temporal en la barra lateral izquierda, para trabajar en paralelo con distintas carpetas sin tener que cerrar la anterior.
- **HU-803:** Como usuario de sesiones temporales, quiero que cada inicio de sesión parta limpio o sin recargar carpetas temporales ajenas, y poder soltar cada directorio individualmente cuando termine de usarlo, para liberar memoria y mantener el espacio de trabajo ordenado sin borrar nada de mi disco.
- **HU-804:** Como escritor que alterna entre carpetas reales, quiero que las cabeceras YAML y notas creadas en los archivos `.md` donde trabajé se conserven intactas en sus carpetas después de soltarlas, para retomar mi trabajo exactamente igual en una sesión futura.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-801` — Acceso a la Estantería orientado al lado izquierdo
- **Requisito EARS:** WHEN el usuario observa la interfaz principal en escritorio THEN el sistema SHALL ubicar los puntos de acceso a la **Estantería** en el lado izquierdo (tanto en la cabecera de la barra lateral de biblioteca como en el bloque izquierdo de navegación superior), junto a las acciones de abrir o añadir carpetas.
- **Escenario principal:** Dado un usuario que busca cambiar de proyecto o añadir otra carpeta a su espacio izquierdo, cuando mira la columna izquierda y la esquina superior izquierda, entonces encuentra inmediatamente el botón y acceso a **Estantería**.
- **Caso límite / error:** WHEN la barra lateral izquierda está oculta (`Ctrl+1`) THEN el sistema SHALL mantener accesible la Estantería desde el acceso superior izquierdo sin desplazarlo a la derecha.
- **Criterio de aceptación (AC-801):** El acceso visual a la Estantería se renderiza en la región izquierda de la ventana y su botón en el extremo derecho queda eliminado.

### `REQ-802` — Redacción clara y orientativa en la Estantería
- **Requisito EARS:** WHEN el usuario abre la **Estantería** THEN el sistema SHALL mostrar un subtítulo explicativo que aclare su función (catálogo de carpetas y proyectos recientes para integrarlos a esta sesión o abrirlos por separado), distinguir visualmente las carpetas **En esta sesión** frente a **Recientes**, y etiquetar cada acción con verbos explícitos (**Añadir a esta sesión**, **Abrir en solitario**, **Soltar de la sesión**, **Quitar del historial**).
- **Escenario principal:** Dado el usuario abriendo la Estantería con 3 carpetas recientes (una ya montada en sesión y dos cerradas), cuando observa la ventana, entonces entiende sin ambigüedad qué carpeta ya está activa en su barra izquierda y puede añadir cualquiera de las otras dos a la sesión actual con un clic.
- **Caso límite / error:** IF la Estantería no tiene proyectos recientes registrados THEN el sistema SHALL explicar claramente cómo empezar (*«Añade una carpeta local para trabajar temporalmente en esta sesión o migra una biblioteca NEO»*) en el idioma activo.
- **Criterio de aceptación (AC-802):** Toda tarjeta, estado y botón dentro de la Estantería muestra textos localizados en el idioma activo y describe explícitamente si la acción añade a la sesión actual o reemplaza la sesión.

### `REQ-803` — Integración simultánea de múltiples directorios en la barra izquierda
- **Requisito EARS:** WHEN el usuario selecciona **Añadir carpeta a esta sesión…** (desde la barra lateral o la Estantería) y elige un directorio válido que aún no está montado THEN el sistema SHALL incorporar dicho directorio como una raíz independiente en la barra lateral izquierda conservando abiertos los directorios ya montados.
- **Escenario principal:** Dado el directorio `Scrivener` montado en la barra izquierda, cuando el usuario añade la carpeta `Notas de Investigación`, entonces ambos directorios aparecen como secciones raíz paralelas e independientes en el panel izquierdo, cada uno con su árbol padre → hijo perezoso y sus hojas navegables.
- **Caso límite / error:** IF el usuario intenta añadir un directorio que ya está montado o una ruta que contiene o es subcarpeta de otra raíz ya montada THEN el sistema SHALL enfocar la raíz existente y mostrar un aviso discreto evitando duplicación o vigilancia superpuesta en disco.
- **Criterio de aceptación (AC-803):** Al menos 2 directorios distintos del sistema de archivos coexisten simultáneamente en el panel lateral izquierdo con edición, guardado y actualización de metadatos independientes por raíz.

### `REQ-804` — Inicio de sesión temporal por privacidad (arranque siempre limpio)
- **Requisito EARS:** WHEN el usuario inicia una nueva sesión de la aplicación THEN el sistema SHALL arrancar siempre limpio sin montar ni explorar automáticamente ningún directorio previo, manteniendo las carpetas recientes o fijadas disponibles en la Estantería para que el usuario elija en cada inicio qué directorios incorporar.
- **Escenario principal:** Dado un usuario que trabajó ayer en dos carpetas temporales o personales y hoy abre Clio de nuevo, cuando arranca la aplicación, entonces por privacidad no se explora ningún directorio automáticamente (`0` accesos no solicitados al disco) y la Estantería en el lado izquierdo muestra sus accesos recientes para ahorrar esfuerzo al seleccionarlos con un clic.
- **Caso límite / error:** IF una carpeta listada en el historial de la Estantería ya no existe en disco cuando el usuario intenta añadirla THEN el sistema SHALL notificarlo de forma recuperable y ofrecer quitar esa entrada obsoleta del historial.
- **Criterio de aceptación (AC-804):** Al reiniciar la aplicación tras cualquier sesión, ningún directorio queda montado ni explorado automáticamente al arrancar, mientras la Estantería conserva los accesos recientes listos para añadir en un clic.

### `REQ-805` — Liberación individual de directorios («Soltar de la sesión»)
- **Requisito EARS:** WHEN el usuario ejecuta **Soltar de la sesión** sobre uno de los directorios montados en la barra lateral o en la Estantería THEN el sistema SHALL desmontar únicamente ese directorio, detener su vigilancia de cambios y liberar su índice de memoria manteniendo activos los demás directorios de la sesión.
- **Escenario principal:** Dado tres directorios montados simultáneamente (`Novela`, `Ensayos`, `Descargas`), cuando el usuario suelta `Descargas`, entonces `Descargas` desaparece de la barra izquierda y libera su memoria mientras `Novela` y `Ensayos` continúan abiertos sin interrupción.
- **Caso límite / error:** WHEN el directorio soltado contenía la hoja actualmente abierta en el editor THEN el sistema SHALL limpiar el área del editor (o enfocar la primera hoja disponible de otra raíz activa) sin afectar las hojas de los demás directorios.
- **Criterio de aceptación (AC-805):** Soltar una raíz entre múltiples montadas la retira del árbol izquierdo, detiene su escucha de eventos del sistema de archivos y deja las demás raíces operativas.

### `REQ-806` — Guardado seguro previo al soltar y conservación de YAML en disco
- **Requisito EARS:** WHEN el usuario suelta un directorio que tiene ediciones pendientes en memoria THEN el sistema SHALL guardar atómicamente esos cambios pendientes antes de desmontarlo y conservar intactos en disco todos los archivos `.md`, cabeceras YAML y metadatos generados en las carpetas trabajadas.
- **Escenario principal:** Dado una hoja editada con sinopsis y estado YAML actualizados dentro de una carpeta montada temporalmente, cuando el usuario suelta esa carpeta, entonces todos los cambios y cabeceras YAML quedan escritos en disco de forma durable antes de liberar la carpeta de la sesión.
- **Caso límite / error:** IF el guardado previo al soltar falla por error de escritura o permiso THEN el sistema SHALL cancelar el desmontaje de ese directorio y alertar al usuario para no perder ni una palabra escrita.
- **Criterio de aceptación (AC-806):** Soltar un directorio tras editar una hoja nunca descarta texto pendiente y preserva byte a byte en disco las cabeceras YAML y metadatos escritos durante la sesión.

### `REQ-807` — Quitar entradas del historial de la Estantería sin borrar el disco
- **Requisito EARS:** WHEN el usuario selecciona **Quitar del historial** sobre una tarjeta en la Estantería THEN el sistema SHALL eliminar esa referencia del catálogo visual de la Estantería sin mover ni borrar ningún archivo ni carpeta del sistema de archivos.
- **Escenario principal:** Dado una carpeta temporal de pruebas que aparece en la Estantería, cuando el usuario pulsa **Quitar del historial**, entonces la portada desaparece de la Estantería y la carpeta original permanece intacta en el disco.
- **Caso límite / error:** WHEN el usuario intenta quitar del historial una carpeta que aún está montada en la sesión actual THEN el sistema SHALL indicar que primero debe soltarse de la sesión (o soltarla y quitarla en dos pasos claros) sin borrar archivos del disco.
- **Criterio de aceptación (AC-807):** Quitar una entrada del historial elimina la tarjeta de la Estantería tras recargar la aplicación y deja `100 %` intactos los archivos originales en disco.

### `REQ-808` — Vista «Todas las hojas» unificada entre directorios montados (Opción A)
- **Requisito EARS:** WHEN existen dos o más directorios montados simultáneamente en la sesión y el usuario selecciona la vista global **Todas las hojas** THEN el sistema SHALL unificar en la lista de hojas y en el tablero de tarjetas todas las hojas cargadas de los directorios montados mostrando en cada tarjeta una insignia discreta con su directorio raíz y subcarpeta de origen.
- **Escenario principal:** Dado `Novela` y `Notas de Investigación` montados en paralelo con carpetas hijas consultadas, cuando el usuario pulsa **Todas las hojas**, entonces ve en una sola lista filtrable las hojas de ambos directorios identificando claramente a qué directorio pertenece cada una.
- **Caso límite / error:** WHEN en dos directorios distintos existen hojas con idéntico nombre de archivo (por ejemplo `inicio.md`) THEN el sistema SHALL mantener las operaciones de abrir, guardar, notas, instantáneas y exportación aisladas por su directorio raíz de origen sin colisiones.
- **Criterio de aceptación (AC-808):** Con dos directorios montados en paralelo, «Todas las hojas» muestra las hojas cargadas de ambas raíces con etiqueta identificativa de origen y sin sobrescribir archivos homónimos al editar.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Rendimiento observable:** Montar o soltar un directorio individual entre varios abiertos se completa en `< 300 ms` sin re-escanear los otros directorios ya montados.
- **Aislamiento entre raíces:** Las operaciones de creación, renombrado, orden manual, filtros o eliminación a papelera dentro de una raíz montada jamás afectan rutas ni ordenamientos de otra raíz montada en paralelo.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

> **Gate Fase 3:** Sin deuda bloqueante.

- *(vacío — todas las aclaraciones resueltas por el humano el 2026-12-03: arranque siempre limpio por privacidad con elección explícita en cada inicio; Opción A de vista «Todas las hojas» unificada entre directorios montados con insignia de origen)*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A y B de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los `REQ-*` usan EARS válido con un único `SHALL` testeable.
- [x] Cero detalles de implementación en este documento.
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada `REQ-*` tiene al menos un escenario y un criterio de aceptación medible.
- [x] Sonda de *grounding* sobre el repositorio ejecutada e incorporada.
