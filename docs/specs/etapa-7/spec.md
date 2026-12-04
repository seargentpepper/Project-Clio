# Especificación — Etapa 7: Estabilización Crítica (Barra Superior, Exportación Real, RAM Segura y Alcance de Carpetas)

> **Estado:** ✅ Aprobada (Fase 3 completada — 0 `[NEEDS CLARIFICATION]`).
> **Regla Fase 2–3:** Solo comportamiento observable, valor y requisitos en sintaxis **EARS**. **Prohibido** incluir nombres de archivos de código fuente, clases, librerías o estructura interna de módulos.
> **Brechas cubiertas:** `GAP-01`, `GAP-02`, `GAP-07`, `GAP-08` ([`audit-v1.0-gaps.md`](../../contracts/audit-v1.0-gaps.md)).

---

## 1. Contexto, Valor y Exclusiones

- **Problema que resuelve:** En la versión `v1.0.0`, los usuarios experimentan fallos bloqueantes en tareas básicas: los botones superiores exigen doble clic y maximizan accidentalmente la ventana, la previsualización/exportación queda trabada en *«Generating preview…»* para todo formato distinto a `.epub`, abrir carpetas con multimedia (como Descargas) dispara el consumo de RAM, y las carpetas padre con subcarpetas (como `Scrivener` con 42 documentos `.md` de 66 totales) ocultan las hojas hijas sin dar visibilidad ni control claro.
- **Actores:** Escritor en escritorio (`>= 1024px`) que abre carpetas reales locales, previsualiza o exporta manuscritos y organiza proyectos jerárquicos.
- **Exclusiones explícitas (fuera de alcance en Etapa 7):**
  - Estantería orientada a la izquierda y sesión temporal multi-directorio simultánea (pertenecen a la **Etapa 8**).
  - Barra de menús completa, modal de Preferencias y rediseño de paleta de comandos (pertenecen a la **Etapa 9**).
  - Menú contextual y controles avanzados de secuenciación en el Tablero de tarjetas (pertenecen a la **Etapa 10**).
  - Búsqueda/reemplazo global, fusión de hojas, plantillas, vista de esquema, modo poesía y múltiples pestañas (pertenecen a **Etapas 11 y 12**).
  - Vistas verticales o móviles `< 1024px` (`DEBT-001`).

---

## 2. Historias de Usuario

- **HU-701:** Como escritor, quiero que un solo clic en cualquier botón de la barra superior ejecute su acción de inmediato, para operar paneles, paleta, exportación, tema y ventana sin frustración ni maximizados accidentales.
- **HU-702:** Como escritor, quiero previsualizar y exportar en `.pdf`, `.docx`, `.epub`, `.html`, `.rtf`, Markdown limpio (`.md`, `.textbundle`, `.textpack`) y texto plano sin bloqueos, para obtener mi manuscrito en el formato editorial que necesito.
- **HU-703:** Como usuario que abre carpetas reales con fotos, audio o binarios, quiero que la aplicación cargue carpetas de forma perezosa y proteja la memoria, para evitar picos de RAM y congelamientos.
- **HU-704:** Como escritor con subcarpetas anidadas, quiero ver y trabajar con todos los documentos `.md` de la carpeta seleccionada y sus subcarpetas cuando lo necesite, para que ningún documento parezca invisible o bloqueado.

---

## 3. Requisitos Funcionales (Sintaxis EARS)

### `REQ-701` — Activación de un solo clic en controles de barra superior
- **Requisito EARS:** WHEN el usuario realiza un clic primario único sobre cualquier botón o ícono contenido dentro de un botón de la barra superior THEN el sistema SHALL ejecutar la acción asignada a ese control en ese primer clic sin iniciar arrastre de ventana.
- **Escenario principal:** Dado el puntero posicionado directamente sobre el trazo del ícono de Exportar o Alternar Biblioteca, cuando el usuario hace un clic único, entonces se abre el panel o modal correspondiente de inmediato.
- **Caso límite / error:** WHEN el usuario realiza doble clic sobre la zona libre de arrastre de la barra superior (fuera de botones e inputs) THEN el sistema SHALL maximizar o restaurar la ventana normalmente.
- **Criterio de aceptación (AC-701):** El 100 % de los botones de la barra superior responden a un único evento de clic sobre su área completa (incluido el gráfico interior) con cero activaciones de arrastre o maximizado accidental.

### `REQ-702` — Previsualización real en todos los formatos de exportación
- **Requisito EARS:** WHEN el usuario abre la ventana de exportación o cambia entre los formatos `.pdf`, `.docx`, `.epub`, `.html`, `.rtf`, Markdown limpio (`.md`, `.textbundle`, `.textpack`) y `.txt` THEN el sistema SHALL generar y mostrar la vista previa correspondiente en menos de `1500 ms` para manuscritos estándar.
- **Escenario principal:** Dado un manuscrito activo, cuando el usuario selecciona `.pdf` (con estilo APA 7 o cualquier otro estilo disponible), luego `.docx` y luego `.html`, entonces en cada cambio el panel derecho actualiza palabras, páginas estimadas y contenido previsualizado sin quedar bloqueado.
- **Caso límite / error:** IF la generación de vista previa falla por cualquier error de datos o formato THEN el sistema SHALL detener el indicador de carga y mostrar un banner de error descriptivo con acción recuperable, nunca un mensaje perpetuo de espera.
- **Criterio de aceptación (AC-702):** Las pruebas automatizadas de contrato y de interfaz verifican previsualización exitosa y salida válida para la totalidad de combinaciones de formato, estilo editorial y tamaño de papel disponibles.

### `REQ-703` — Claridad de propósito para exportación Markdown limpio
- **Requisito EARS:** WHEN el usuario selecciona la pestaña de exportación Markdown en el panel de exportación THEN el sistema SHALL presentarla identificada como «Markdown limpio» con una descripción breve que indique que unifica hojas, elimina anotaciones privadas/cabeceras internas y permite empaquetar imágenes locales (`.textbundle` / `.textpack`).
- **Escenario principal:** Dado el usuario en el modal de exportación, cuando observa la barra de formatos, entonces los formatos editoriales finales (`.pdf`, `.epub`, `.docx`, `.html`, `.rtf`) anteceden a «Markdown limpio» y `.txt`, comprendiendo la utilidad de ensamblado y limpieza del formato Markdown.
- **Caso límite / error:** WHEN la hoja o grupo contiene comentarios privados o notas al margen y está activa la opción de limpieza THEN el sistema SHALL omitirlos tanto en la vista previa como en el archivo Markdown exportado.
- **Criterio de aceptación (AC-703):** El usuario distingue visualmente la pestaña «Markdown limpio» con su texto explicativo y su resultado compilado omite bloques YAML internos y comentarios privados cuando las casillas de limpieza están activas.

### `REQ-704` — Conteo ligero inicial y carga bajo demanda padre → hijo
- **Requisito EARS:** WHEN el usuario abre una carpeta de trabajo en el disco THEN el sistema SHALL calcular un conteo ligero total de documentos `.md` sin leer sus cuerpos ni archivos multimedia, presentar el árbol lateral colapsado inicialmente con únicamente las hojas directas de la raíz cargadas, e incorporar bajo demanda las hojas de cualquier directorio hijo cuando el usuario haga clic en él o lo despliegue.
- **Escenario principal:** Dado un directorio con decenas de subcarpetas (incluidas carpetas con archivos multimedia o sin documentos `.md`), cuando el usuario lo abre, entonces solo se cargan las hojas de la raíz y al hacer clic sobre una subcarpeta hija se cargan y quedan disponibles para consulta sus documentos `.md` en la sesión.
- **Caso límite / error:** WHEN el usuario activa la opción de ocultar carpetas vacías de documentos `.md` THEN el sistema SHALL omitir en el árbol lateral las ramas que no contengan ningún documento `.md` ni directo ni en sus descendientes.
- **Criterio de aceptación (AC-704):** Al abrir una carpeta con subcarpetas anidadas, ninguna subcarpeta inicia expandida ni lee cuerpos `.md` anidados; al hacer clic en una subcarpeta hija sus hojas se incorporan a la sesión, y las carpetas sin `.md` pueden ocultarse sin modificar ningún archivo en disco.

### `REQ-705` — Protección de RAM en vigilancia, guardado y respaldos `.zip`
- **Requisito EARS:** WHEN el usuario abre o trabaja dentro de una carpeta que contiene archivos multimedia o binarios ajenos a la escritura THEN el sistema SHALL excluir dichos archivos binarios de la lectura en memoria durante el escaneo, la vigilancia de cambios y el empaquetado de respaldos `.zip` por streaming directo a disco.
- **Escenario principal:** Dado un directorio heterogéneo (como la carpeta Descargas del usuario con archivos de audio, ejecutables o carpetas de aplicaciones), cuando se abre y se edita un documento `.md`, entonces la aplicación no lee el contenido de archivos no `.md`, no vuelve a escanear todo el disco en cada guardado y mantiene estable el uso de memoria.
- **Caso límite / error:** IF un archivo de imagen referenciado dentro del proyecto excede un umbral seguro o es un archivo remoto no descargado en la nube THEN el sistema SHALL omitirlo del respaldo `.zip` registrándolo en la lista de omitidos sin elevar el consumo de RAM ni abortar la sesión.
- **Criterio de aceptación (AC-705):** Un respaldo `.zip` o la vigilancia de cambios sobre una carpeta con archivos binarios grandes no carga los binarios en memoria y mantiene el delta de RAM por debajo de `100 MB` sobre el consumo base.

### `REQ-706` — Política segura de respaldo diario con aviso y activación explícita
- **Requisito EARS:** WHEN el usuario abre una carpeta que aún no tiene el respaldo diario automático activado THEN el sistema SHALL mantener desactivado dicho respaldo por defecto sin comprimir la carpeta ni crear archivos ocultos automáticamente, y SHALL mostrar un aviso discreto no bloqueante con opción explícita para activarlo en esa carpeta.
- **Escenario principal:** Dado un usuario que abre por primera vez su carpeta personal de Descargas para inspeccionar algunos documentos `.md`, cuando la abre, entonces no se dispara ninguna compresión `.zip` inesperada en segundo plano y aparece un aviso discreto que permite activar el respaldo diario con un clic si esa carpeta sí es un proyecto de escritura.
- **Caso límite / error:** WHEN el usuario activa el respaldo diario desde el aviso o solicita un respaldo manual THEN el sistema SHALL guardar dicha preferencia por carpeta en la configuración de la aplicación y ejecutar el respaldo `.zip` por streaming incluyendo únicamente archivos del proyecto (`.md`, `.markdown`, `.bib`, metadatos internos e imágenes locales válidas).
- **Criterio de aceptación (AC-706):** Abrir una carpeta sin respaldo activado no crea archivos `.zip` ni carpetas ocultas y presenta un aviso discreto con acción explícita para habilitar el respaldo diario automático de esa carpeta.

### `REQ-707` — Hojas directas por defecto y conmutador de subcarpetas
- **Requisito EARS:** WHEN el usuario selecciona una carpeta que contiene subcarpetas con documentos `.md` THEN el sistema SHALL mostrar por defecto únicamente las hojas directas de esa carpeta (con el conmutador «Incluir subcarpetas» desactivado inicialmente), y SHALL cargar e incluir todas las hojas descendientes mostrando la subcarpeta de origen en cada tarjeta cuando el usuario active dicho conmutador.
- **Escenario principal:** Dado un directorio padre con `6` hojas en raíz y `36` hojas distribuidas en subcarpetas (`42` en total), cuando el usuario selecciona el directorio padre, ve por defecto las `6` hojas directas; al hacer clic en cualquier subcarpeta hija accede a sus hojas, o al activar «Incluir subcarpetas» visualiza e interactúa con las `42` tarjetas en la lista y en el tablero mostrando en las descendientes su etiqueta de subcarpeta.
- **Caso límite / error:** WHEN está activo el filtro «Todas las hojas» o «Incluir subcarpetas» y el usuario intenta reordenar manualmente hojas de distintas carpetas THEN el sistema SHALL indicar claramente en la vista en qué carpeta específica debe posicionarse para fijar orden manual o permitir cambiar entre reglas globales de ordenación (título, fecha, palabras).
- **Criterio de aceptación (AC-707):** Al seleccionar una carpeta padre (muestra `6` directas + `36` en subcarpetas = `42` totales), inicialmente muestra las `6` hojas directas, y al activar «Incluir subcarpetas» o navegar a los hijos permite consultar e interactuar con las `42` hojas mostrando la subcarpeta de origen.

### `REQ-708` — Transparencia de contadores en barra lateral
- **Requisito EARS:** WHEN la barra lateral muestra el contador numérico junto a una carpeta con subcarpetas THEN el sistema SHALL distinguir con claridad el conteo de hojas directas frente al total acumulado del subárbol (por ejemplo `6 / 42` y detalle explicativo al pasar el cursor).
- **Escenario principal:** Dado una carpeta con `6` hojas propias y `36` en subcarpetas (`42` en total), cuando el usuario observa el árbol lateral, entonces identifica inmediatamente que existen `6` hojas en ese nivel y `42` sumando las subcarpetas, comprendiendo por qué al entrar ve `6` por defecto.
- **Caso límite / error:** IF el conteo de una subcarpeta cambia por creación, borrado o edición externa THEN el sistema SHALL actualizar únicamente las ramas afectadas sin parpadeos ni bloqueo de la interfaz.
- **Criterio de aceptación (AC-708):** Todo directorio con subcarpetas muestra con precisión el par directas y total (`directas / totales`), actualizándose incrementalmente al crear, renombrar o borrar hojas.

---

## 4. Casos Límite y Requisitos No Funcionales Observables

- **Rendimiento observable:** Apertura de una carpeta con `500` archivos no-Markdown mezclados con `50` archivos `.md` en `< 500 ms` sin congelamiento de la ventana.
- **Integridad de datos:** Cero modificaciones de bytes o fechas de modificación en archivos `.md` al navegar o cambiar el conmutador de subcarpetas; cero creación automática de carpetas ocultas al solo explorar un directorio ajeno.

---

## 5. Deuda de Clarificación (`[NEEDS CLARIFICATION]`)

> **Gate Fase 3:** Sin deuda bloqueante.

- *(vacío — todas las aclaraciones resueltas por el humano el 2026-12-03: directas por defecto + conteo ligero total + carga progresiva al clicar hijos; aviso no bloqueante con opción para activar respaldo diario automático)*

---

## 6. Checklist de Salida de Fase 3

- [x] Bloques A y B de Fase 1 respondidos explícitamente por el humano.
- [x] Todos los `REQ-*` usan EARS válido con un único `SHALL` testeable.
- [x] Cero detalles de implementación en este documento.
- [x] Cero marcadores `[NEEDS CLARIFICATION]`.
- [x] Cada `REQ-*` tiene al menos un escenario y un criterio de aceptación medible.
- [x] Sonda de *grounding* sobre el repositorio ejecutada e incorporada.
