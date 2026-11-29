# Especificación — Etapa 0: Cascarón Interactivo de Escritorio, Preferencias Base e Idiomas

> **Cumplimiento SDD (Fases 2 y 3):** Este documento define exclusivamente comportamiento observable, historias de usuario, requisitos funcionales en sintaxis **EARS** con un único `SHALL` verificable por requisito, casos límite y criterios de aceptación medibles. No incluye nombres de librerías, clases ni rutas internas de código.

---

## 1. Contexto, Valor y Exclusiones (Respuestas de Fase 1)

- **Problema que resuelve:** Entregar el cimiento nativo multiplataforma (*Windows-First*, compatible con Linux y macOS) y el cascarón visual interactivo estilo estudio editorial (inspirado en Ulysses y la serenidad de NEO) para validar la ergonomía espacial, la respuesta instantánea de ventana, el sistema cromático, los idiomas y la persistencia segura de preferencias antes de acoplar el motor de archivos y el editor de texto.
- **Actores:**
  - *Autor / Investigador en escritorio:* Interactúa con la ventana principal, alterna paneles, cambia temas/idiomas y utiliza atajos de teclado o la paleta rápida de comandos.
  - *Sistema anfitrión (Windows, Linux, macOS):* Gestiona el ciclo de vida de la ventana, el idioma regional por defecto y el almacenamiento local de preferencias del usuario.
- **Exclusiones explícitas (fuera de alcance en Etapa 0):**
  - Apertura, indexación, vigilancia o edición de archivos y carpetas de manuscritos en disco (corresponde a Etapa 1).
  - Motor de edición de texto enriquecido/híbrido y escritura de documentos (corresponde a Etapa 2).
  - Motor de compilación y exportación documental (corresponde a Etapa 5).
  - Vistas verticales para teléfono o tableta vertical (diferidas formalmente como `DEBT-001` para una fase futura post-core).
  - Funcionalidades opcionales heredadas fuera del núcleo actual como guiones cinematográficos, portadas generadas por IA o aplicación móvil acompañante (conservadas únicamente como referencia pasiva bajo `DEBT-002`).

---

## 2. Historias de Usuario

- **HU-01 (Ventana estilo Apple adaptada a cada SO):** Como usuario de Windows o Linux, quiero una ventana sin bordes clásicos pesados con una barra superior unificada de 44 px y controles de ventana en su posición natural para mi sistema operativo, para disfrutar la precisión visual de macOS sin romper mi memoria muscular.
- **HU-02 (Arquitectura espacial de 3 paneles + Inspector):** Como escritor o investigador, quiero visualizar y plegar al instante los paneles de Biblioteca, Lista de Hojas, Lienzo Principal e Inspector lateral, para pasar sin esfuerzo de organizar estructura a leer o concentrarme.
- **HU-03 (Modo Concentración sin distracciones):** Como autor en fase de borrador, quiero activar un modo de concentración con un atajo que oculte los paneles periféricos y atenúe los controles superiores, para enfocarme exclusivamente en la página.
- **HU-04 (Paleta rápida de comandos por teclado):** Como usuario intensivo de teclado, quiero abrir una paleta rápida con `Ctrl/Cmd + K` que filtre y ejecute acciones de vista, tema e idioma sin tocar el ratón.
- **HU-05 (Temas editoriales y contadores sobrios):** Como autor sensible a la fatiga visual, quiero alternar entre los temas *Light*, *Paper* y *Night* con tipografía abierta universal y contadores de ancho fijo sin animaciones distractivas.
- **HU-06 (Idioma automático y continuidad entre sesiones):** Como usuario internacional, quiero que la aplicación inicie en mi idioma disponible en menos de medio segundo y recuerde exactamente el tamaño de ventana, tema y paneles abiertos aunque cierre el programa o falle un archivo de configuración previo.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-001` — Arranque inicial asíncrono y tiempo de apertura
- **Requisito EARS:** WHEN el usuario inicia la aplicación en frío THEN el sistema SHALL presentar la ventana interactiva hidratada con idioma, tema y estado de paneles en un tiempo inferior a 500 milisegundos sin bloquear el hilo de interfaz.
- **Escenario principal:** Dado un equipo Windows con estado inicial limpio, cuando el usuario abre el ejecutable, entonces la interfaz completa se muestra lista para recibir teclado o clics en menos de 500 ms sin pantallas en blanco prolongadas.
- **Criterio de aceptación (`AC-001`):** Medición desde el inicio del proceso hasta el primer renderizado interactivo completo `< 500 ms` y cero llamadas síncronas bloqueantes entre interfaz y núcleo nativo.

### `REQ-002` — Restricción de geometría horizontal de escritorio
- **Requisito EARS:** WHILE la aplicación se encuentra abierta el sistema SHALL imponer una anchura mínima de ventana de 1024 píxeles y una altura mínima de 640 píxeles orientadas exclusivamente a uso en escritorio y tableta horizontal.
- **Escenario principal:** Dado que la ventana está en modo restaurado, cuando el usuario arrastra el borde lateral para estrecharla, entonces la ventana detiene su reducción exactamente en 1024 px manteniendo íntegra la maquetación horizontal sin colapsar a vistas móviles.
- **Criterio de aceptación (`AC-002`):** Imposibilidad de redimensionar la ventana por debajo de `1024 × 640 px` y ausencia de rupturas o desbordamientos horizontales en `1024 px`, `1440 px` y `1920 px`.

### `REQ-003` — Barra superior unificada y arrastre de ventana
- **Requisito EARS:** WHILE la aplicación está en modo de ventana normal o maximizada el sistema SHALL mostrar una barra superior unificada de 44 píxeles de altura que permita arrastrar la ventana desde sus áreas libres y alternar maximizado con doble clic.
- **Escenario principal:** Dado el cascarón abierto, cuando el usuario mantiene pulsado el cursor sobre una zona libre de botones de la barra superior de 44 px y mueve el ratón, entonces la ventana se desplaza fluidamente por el escritorio.
- **Criterio de aceptación (`AC-003`):** Altura medida de barra superior exactamente igual a `44 px`, separación inferior de `1 px` y arrastre/maximizado nativo funcional.

### `REQ-004` — Controles de ventana en Windows y Linux
- **Requisito EARS:** WHERE la aplicación se ejecuta en Windows o Linux el sistema SHALL ubicar los botones de minimizar, maximizar/restaurar y cerrar en el extremo derecho de la barra superior unificada sin mostrar controles de semáforo en el extremo izquierdo.
- **Escenario principal:** Dado el entorno Windows o Linux, cuando se renderiza la barra superior, entonces los tres botones de control aparecen a la derecha y ejecutan minimizar, alternar maximizado y cerrar ventana respectivamente.
- **Criterio de aceptación (`AC-004`):** Verificación visual y funcional de los tres controles en el extremo derecho y ausencia total de botones circulares tipo semáforo en el extremo izquierdo en Windows y Linux.

### `REQ-005` — Controles de ventana exclusivos en macOS
- **Requisito EARS:** WHERE la aplicación se ejecuta en macOS el sistema SHALL presentar los controles de ventana estilo semáforo en el extremo izquierdo de la barra superior unificada y omitir los controles duplicados del extremo derecho.
- **Escenario principal:** Dado el entorno macOS, cuando se muestra la barra superior de 44 px, entonces el espacio izquierdo aloja el semáforo de ventana y el extremo derecho queda reservado únicamente a herramientas de acción del estudio.
- **Criterio de aceptación (`AC-005`):** En plataforma `macos`, renderizado izquierdo activo y cero controles de cierre/minimizado en la esquina derecha.

### `REQ-006` — Disposición interactiva de paneles laterales e Inspector
- **Requisito EARS:** WHEN el usuario acciona los controles de barra o los atajos `Ctrl/Cmd+1` (Biblioteca), `Ctrl/Cmd+2` (Lista de Hojas) o `Ctrl/Cmd+4` (Inspector) THEN el sistema SHALL alternar individualmente la visibilidad del panel correspondiente preservando el estado de los demás paneles.
- **Escenario principal:** Dado que Biblioteca, Lista de Hojas y Lienzo están visibles e Inspector oculto, cuando el usuario pulsa `Ctrl+1` y luego `Ctrl+4`, entonces Biblioteca se oculta, Lista de Hojas permanece visible e Inspector se despliega a la derecha.
- **Criterio de aceptación (`AC-006`):** Respuesta inmediata (`< 16 ms` al inicio de transición) ante clic y atajo para cada uno de los paneles (`Biblioteca`, `Lista de Hojas`, `Inspector`), funcionando también en distribuciones de teclado no estadounidenses.

### `REQ-007` — Modo Concentración libre de distracciones
- **Requisito EARS:** WHEN el usuario activa el Modo Concentración mediante `Ctrl/Cmd+3` o su botón dedicado THEN el sistema SHALL ocultar simultáneamente Biblioteca, Lista de Hojas e Inspector centrando el Lienzo de Escritura y restaurar la combinación previa de paneles al desactivarlo.
- **Escenario principal:** Dado que el usuario tiene abiertos Biblioteca e Inspector, cuando pulsa `Ctrl+3`, entonces todos los paneles laterales se pliegan dejando únicamente el lienzo tranquilo con barra superior auto-atenuable; al volver a pulsar `Ctrl+3`, reaparecen exactamente Biblioteca e Inspector.
- **Criterio de aceptación (`AC-007`):** Colapso completo de paneles periféricos al entrar en Modo Concentración y restauración exacta del estado previo de paneles al salir.

### `REQ-008` — Paleta rápida de comandos por teclado
- **Requisito EARS:** WHEN el usuario pulsa `Ctrl/Cmd+K` THEN el sistema SHALL abrir un diálogo modal de búsqueda rápida navegable íntegramente con teclado que permita filtrar y ejecutar cambios de paneles, modo concentración, tema visual e idioma, cerrándose con `Escape`.
- **Escenario principal:** Dado cualquier estado de paneles, cuando el usuario pulsa `Ctrl+K`, escribe el nombre de un tema o acción, navega con flechas arriba/abajo y pulsa `Enter`, entonces la acción se ejecuta inmediatamente y el diálogo se cierra devolviendo el foco a la ventana.
- **Criterio de aceptación (`AC-008`):** Apertura con `Ctrl/Cmd+K`, filtrado instantáneo por texto, navegación completa con flechas/`Enter`/`Escape` y ejecución verificada de acciones de tema, idioma y paneles.

### `REQ-009` — Sistema de tres temas editoriales y disciplina visual
- **Requisito EARS:** WHEN el usuario selecciona el tema *Light*, *Paper* o *Night* THEN el sistema SHALL actualizar sin recargar la ventana la totalidad de superficies tintadas, bordes de 1 píxel, acento único y tipografías abiertas empaquetadas.
- **Escenario principal:** Dado el tema *Light* activo, cuando el usuario elige *Paper* o *Night*, entonces todas las columnas, cabeceras, diálogos y estados vacíos adoptan la nueva paleta en el mismo fotograma sin destellos blancos ni dependencia de fuentes propietarias del sistema operativo.
- **Criterio de aceptación (`AC-009`):** Cambio instantáneo entre *Light*, *Paper* y *Night* sin recarga de página, cero uso de emojis como iconografía de interfaz y contadores numéricos renderizados con dígitos tabulares de ancho constante sin animaciones tipo odómetro.

### `REQ-010` — Internacionalización multilingüe con respaldo seguro
- **Requisito EARS:** WHEN la aplicación resuelve textos de interfaz para cualquiera de los 19 idiomas soportados THEN el sistema SHALL mostrar la traducción correspondiente al idioma activo y recurrir automáticamente a la variante base del idioma o al texto original en inglés si una clave específica no existe.
- **Escenario principal:** Dado que el usuario cambia el idioma activo a español (`es`) o francés canadiense (`fr-CA`), cuando la interfaz se renderiza, entonces todas las etiquetas traducidas cambian al idioma elegido y cualquier cadena nueva aún no traducida en la variante regional cae primero al idioma base (`fr`) y finalmente a inglés (`en`) sin mostrar claves vacías ni códigos rotos.
- **Criterio de aceptación (`AC-010`):** Cobertura operativa de los 19 catálogos migrados, cadena de respaldo `regional → base → en` verificada por prueba automatizada y cambio de idioma en caliente sin reiniciar el proceso.

### `REQ-011` — Persistencia entre sesiones de preferencias y geometría
- **Requisito EARS:** WHEN el usuario modifica el tema, el idioma, la visibilidad de paneles o la geometría de la ventana y reinicia la aplicación THEN el sistema SHALL restaurar de forma idéntica dichas preferencias mediante escritura atómica fuera de cualquier carpeta de manuscritos del usuario.
- **Escenario principal:** Dado que el usuario activa el tema *Night*, idioma `es`, oculta Biblioteca y redimensiona la ventana a `1440 × 900`, cuando cierra la aplicación y vuelve a abrirla, entonces la ventana reaparece en `1440 × 900` con tema *Night*, idioma `es` y Biblioteca oculta.
- **Criterio de aceptación (`AC-011`):** Persistencia verificada tras cierre y reapertura para tema, idioma, visibilidad de paneles y dimensiones de ventana.

### `REQ-012` — Recuperación silenciosa ante configuración ausente o corrupta
- **Requisito EARS:** IF el archivo de preferencias no existe en el primer uso o contiene datos corruptos al arrancar THEN el sistema SHALL iniciar normalmente aplicando valores predeterminados seguros (tema *Light*, idioma del sistema o inglés, tres paneles visibles) sin bloquear el arranque ni mostrar diálogos de error intrusivos.
- **Escenario principal:** Dado un archivo de preferencias truncado o inválido en disco, cuando el usuario lanza la aplicación, entonces esta arranca en menos de 500 ms con la configuración predeterminada limpia y registra el incidente únicamente en el diagnóstico interno.
- **Criterio de aceptación (`AC-012`):** Prueba automatizada con archivo inexistente y con contenido corrupto demostrando arranque exitoso con valores por defecto y cero pánicos o bloqueos.

### `REQ-013` — Aviso discreto no bloqueante ante fallo de guardado de preferencias
- **Requisito EARS:** IF el sistema operativo impide persistir un cambio de preferencias en disco THEN el sistema SHALL mantener el cambio aplicado en la sesión activa y mostrar una notificación flotante temporal no bloqueante informando que no pudo guardarse en disco.
- **Escenario principal:** Dado un directorio de configuración en solo lectura o sin permisos, cuando el usuario cambia al tema *Paper*, entonces la interfaz pasa a *Paper* de inmediato y aparece un aviso discreto en una esquina durante unos segundos sin interrumpir el uso de la ventana.
- **Criterio de aceptación (`AC-013`):** Ante fallo simulado de escritura, el estado en memoria se conserva, no se produce cierre inesperado y se presenta un único aviso flotante descartable.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Teclados internacionales:** Los atajos `Ctrl/Cmd+1/2/3/4` y `Ctrl/Cmd+K` deben responder de forma consistente independientemente de la distribución física del teclado (QWERTY, Español/Latinoamericano, AZERTY, QWERTZ, Dvorak).
- **Aislamiento total respecto al código legado:** Ningún recurso gráfico, tipográfico ni de traducción cargado en tiempo de ejecución puede leerse desde la carpeta legada `neo/`; todos los activos necesarios deben operar de forma autónoma tras ejecutar el retiro del Lote 0.
- **Estabilidad visual de contadores:** Los indicadores numéricos de muestra en cabeceras, grupos e inspector deben mantener alineación tabular fija (`tabular-nums`) para no desplazar etiquetas adyacentes al cambiar de cifra.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

- *(vacío — todos los puntos de alcance, exclusiones, comportamiento por plataforma y dirección visual fueron resueltos en Fase 1).*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A y B (y C, D) de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los `REQ-001` a `REQ-013` usan sintaxis EARS válida con un único resultado `SHALL` testeable por requisito.
- [x] Cero detalles de implementación (sin nombres de librerías, clases ni rutas de código) en este documento.
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada `REQ-*` tiene escenario principal y criterio de aceptación medible (`AC-001` a `AC-013`).
- [x] Sonda de *grounding* ejecutada sobre el repositorio (19 catálogos de idioma reales, tipografías OFL empaquetadas, variables cromáticas y los 5 prototipos de escritorio).
