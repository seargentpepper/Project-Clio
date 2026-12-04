# Roadmap de Estabilización y Evolución — Proyecto Clio (`v1.1` / `v1.2`)

> **Punto de partida:** Núcleo `v1.0.0-stage6` completado y auditado internamente en [`iteration-6.md`](reports/iteration-6.md).
> **Base diagnóstica:** [`docs/contracts/audit-v1.0-gaps.md`](contracts/audit-v1.0-gaps.md) (`GAP-01` a `GAP-10`) y especificación funcional [`menu bar`](../stitch_ui_clone_app/stitch_ui_clone_app/ulysses_mobile_ui_principal/menu%20bar).
> **Cadencia de trabajo:** Iteraciones progresivas bajo metodología **SDD (Fases 1–8)** con **revisión manual obligatoria de UI** por parte del autor al cierre de cada Bloque (cada 2–3 iteraciones grandes).

---

## 1. Principios de Gobernanza del Roadmap

1. **Estabilidad y datos antes que funciones nuevas:** Ninguna característica nueva de `menu bar` se implementa antes de resolver los bugs bloqueantes de interacción, exportación, consumo de RAM y navegación de archivos (`Bloque I`).
2. **Gate SDD estricto por etapa:** Ninguna etapa inicia Fase 6 (TDD) sin cerrar todos los `[NEEDS CLARIFICATION]` de su `spec.md`, aprobar `plan.md` (con matriz de trazabilidad) y desglosar `tasks.md`.
3. **Checkpoint humano de UI entre bloques:** Al concluir el Gate técnico de Fase 7 de cada bloque, se ejecuta una sesión guiada de prueba manual en la aplicación real antes de iniciar el bloque siguiente.

---

## 2. Bloques de Entrega y Checkpoints Manuales de UI

### Bloque I — Estabilización Crítica, Estantería Multi-Directorio, Barra de Menús y Cero Spanglish (`v1.1.0-alpha.1` → `v1.1.0-beta.1`)

#### Etapa 7 (`v1.1.0-alpha.1`) — Estabilización Crítica: Barra Superior, Exportación Real, RAM Segura y Alcance de Carpetas ✅ *(CERRADA — Iteración 7)*
- **Brechas resueltas:** `GAP-01`, `GAP-02`, `GAP-07`, `GAP-08`.
- **Deudas pagadas:** `DEBT-003`, `DEBT-004`, `DEBT-005`, `DEBT-006`.
- **Objetivos observables:**
  - Un solo clic en cualquier botón de la barra superior ejecuta su acción sin arrastrar ni maximizar la ventana accidentalmente.
  - Previsualización y exportación reales para **PDF, DOCX, EPUB, HTML, RTF, Markdown limpio (`.md`, `.textbundle`, `.textpack`) y Texto plano**, con manejo de errores visible si falla cualquier formato.
  - Apertura segura de carpetas grandes o con multimedia (`Downloads`, proyectos mixtos) sin picos de RAM: respaldo `.zip` en streaming limitado exclusivamente a archivos de escritura/proyecto (opt-in con aviso discreto no bloqueante), conteo ligero total de `.md`, carga bajo demanda al hacer clic en hijos, ocultamiento opcional de carpetas vacías de `.md` y mutación incremental de índice sin re-escaneos totales al guardar.
  - Visualización transparente de carpetas padre e hijas: hojas directas visibles por defecto, contador dual (`directas / totales`) y conmutador para incluir subcarpetas e interactuar con los 42/66 `.md` de `Scrivener`/`Docus` desde Lista y Tablero de tarjetas.
- **Spec, Plan, Tareas e Informe:** [`etapa-7/spec.md`](specs/etapa-7/spec.md) ✅ · [`etapa-7/plan.md`](specs/etapa-7/plan.md) ✅ · [`etapa-7/tasks.md`](specs/etapa-7/tasks.md) ✅ · [`iteration-7.md`](reports/iteration-7.md) ✅.

#### Etapa 8 (`v1.1.0-alpha.2`) — Estantería Orientada a la Izquierda y Sesión Multi-Directorio Temporal ✅ *(CERRADA — Iteración 8)*
- **Brechas resueltas:** `GAP-09`, `GAP-10`.
- **Deudas pagadas:** `DEBT-012`.
- **Objetivos observables:**
  - Acceso a la **Estantería** orientado al **lado izquierdo** (junto al panel de biblioteca y controles de carpetas) con redacción clara y explicativa que distinga proyectos en sesión actual vs. recientes y acciones explícitas (*«Añadir a esta sesión»*, *«Abrir en solitario»*, *«Quitar del historial»*).
  - **Integración simultánea de múltiples directorios** en paralelo en la barra izquierda durante la sesión temporal, coexistiendo sin tener que cerrar el directorio previo.
  - **Inicio de sesión siempre limpio por privacidad** (el usuario decide en cada arranque qué directorios explorar; accesos recientes guardados en Estantería para ahorrar esfuerzo), **vista «Todas las hojas» unificada entre raíces montadas** con insignia de origen, y liberación individual (**«Soltar de la sesión»** uno por uno) conservando intactas en disco las cabeceras YAML y archivos donde se trabajó.
- **Spec, Plan, Tareas e Informe:** [`etapa-8/spec.md`](specs/etapa-8/spec.md) ✅ · [`etapa-8/plan.md`](specs/etapa-8/plan.md) ✅ · [`etapa-8/tasks.md`](specs/etapa-8/tasks.md) ✅ · [`iteration-8.md`](reports/iteration-8.md) ✅.

#### Etapa 9 (`v1.1.0-beta.1`) — Barra de Menús Homologada, Preferencias (`Ctrl+,`), Cero Spanglish y `Ctrl+K` Guiado ✅ *(CERRADA — Iteración 9)*
- **Brechas resueltas:** `GAP-03`, `GAP-04`, `GAP-05` *(parcial: funciones compatibles con el motor actual)*.
- **Deudas pagadas:** `DEBT-007`, `DEBT-008`.
- **Objetivos observables:**
  - Barra de menús completa en **segunda franja dedicada** debajo de la barra de título (soportando crecimiento futuro sin truncarse) con 6 dominios (**Archivo, Edición, Marcado, Visualización, Proyecto, Ayuda**), navegación por teclado y atajos homologados visibles en cada ítem.
  - Modal dedicada de **Preferencias (`Ctrl+,`)** con pestañas claras (General e Idioma, Apariencia y Tipografía, Editor, Respaldos, Carpetas y Sesión) para cambiar los 19 idiomas sin buscar en paletas ocultas.
  - **Cero Spanglish y términos naturales:** 100 % de las claves activas de interfaz traducidas al español y reactivas al cambio de idioma sin reiniciar, eliminando jerga opaca (*Corkboard/Glue/Darlings/Snapshots*) en favor de términos naturales autoexplicativos en todos los idiomas y eliminando referencias legadas a `NEO`.
  - Paleta **`Ctrl+K` rediseñada:** subtítulos explicativos en lenguaje natural en cada comando y búsqueda difusa de hojas/carpetas del proyecto junto a las acciones.
- **Spec, Plan, Tareas e Informe:** [`etapa-9/spec.md`](specs/etapa-9/spec.md) ✅ · [`etapa-9/plan.md`](specs/etapa-9/plan.md) ✅ · [`etapa-9/tasks.md`](specs/etapa-9/tasks.md) ✅ · [`iteration-9.md`](reports/iteration-9.md) ✅.

> #### 🛑 Checkpoint Manual de UI #1 (Cierre de Bloque I — tras Etapas 7, 8 y 9)
> **Guion detallado ejecutable:** [`checkpoint-ui-1.md`](checkpoints/checkpoint-ui-1.md)  
> **Objetivo:** Verificar en la app compilada en Windows que la experiencia base se siente terminada, predecible, ligera y multisesión antes de añadir nuevas herramientas.
> **Guion de prueba manual:**
> 1. Abrir la app y hacer **1 solo clic** en cada botón superior, menú desplegable y botón de cierre/maximizado: confirmar cero dobles clics y cero maximizados accidentales.
> 2. Abrir la **Estantería** desde su ubicación orientada al **lado izquierdo**, comprobar que su texto explica claramente qué es cada sección y añadir **2 o más directorios simultáneos** a la sesión (p. ej. `Docus/Scrivener` + otro directorio de notas).
> 3. Soltar uno de los directorios de forma individual y verificar que desaparece de la barra izquierda, libera vigilancia/RAM, conserva las cabeceras YAML/archivos donde se trabajó intactos en disco y mantiene el otro directorio activo; reiniciar la app para verificar el inicio de sesión temporal.
> 4. Abrir `Downloads` (carpeta heterogénea con binarios/multimedia) observando el Administrador de Tareas: confirmar RAM acotada y árbol colapsado sin congelamientos, y verificar en `Docus/Scrivener` el acceso real a los 42 / 66 archivos `.md` al activar el alcance con subcarpetas.
> 5. Abrir Exportación Rápida (`Ctrl+6`) y recorrer **PDF → DOCX → EPUB → HTML → RTF → Markdown limpio → Texto**: confirmar previsualización real en todos sin quedar en *«Generating preview…»*.
> 6. Abrir **Preferencias (`Ctrl+,`)**, cambiar entre `Español` e `English`, verificar reactividad instantánea y ausencia total de Spanglish en Estantería, Lista, Corcho, Inspector, Exportación, Barra de Menús y `Ctrl+K`.

---

### Bloque II — Corcho Accionable y Herramientas de Manuscrito Largo (`v1.1.0-rc.1` → `v1.1.0`)

#### Etapa 10 (`v1.1.0-rc.1`) — Tablero de Tarjetas Accionable (Menú Contextual, Secuenciación sin Arrastre y Selección en Lote) ✅ *(CERRADA — Iteración 10)*
- **Brechas resueltas:** `GAP-06`.
- **Deudas pagadas:** `DEBT-009`.
- **Objetivos observables:**
  - Bloqueo del menú contextual nativo del navegador fuera de campos editables de texto.
  - Cada tarjeta del tablero ofrece menú contextual con clic derecho + botón `⋯` (abrir en editor/dividido, nueva tarjeta después, duplicar, secuenciar al inicio/antes/después/final, mover a carpeta por submenú, cambiar estado, renombrar `F2`, guardar versión, exportar hoja, papelera).
  - Controles visibles de ordenamiento, *«Fijar orden actual como manual»*, secuenciación por teclado (`Alt+Flechas`) y **selección múltiple en lote (`Ctrl+clic` / `Shift+clic`)** integrada directamente en Etapa 10.
  - Indicador de carpeta de origen en tarjetas cuando se visualizan subcarpetas o «Todas las hojas».
- **Spec, Plan, Tareas e Informe:** [`etapa-10/spec.md`](specs/etapa-10/spec.md) ✅ · [`etapa-10/plan.md`](specs/etapa-10/plan.md) ✅ · [`etapa-10/tasks.md`](specs/etapa-10/tasks.md) ✅ · [`iteration-10.md`](reports/iteration-10.md) ✅.

#### Etapa 11 (`v1.1.0`) — Herramientas de Manuscrito Largo (Búsqueda/Reemplazo Global, Fusión, Plantillas e `incluir_en_compilacion`)
- **Brechas resueltas:** `GAP-05` *(capacidades editoriales nuevas de `menu bar`)*.
- **Deudas pagadas:** `DEBT-010`.
- **Objetivos observables (a especificar en Fase 1–3 al abrir Etapa 11):**
  - **Buscar y reemplazar global** en todo el proyecto con soporte de expresiones regulares (*Regex*), resultados agrupados por hoja y reemplazo individual o masivo con respaldo previo.
  - **Fusionar documentos (*Merge*):** unir secuencialmente hojas seleccionadas conservando notas e historial seguro.
  - **Plantillas de documentos:** crear hojas desde plantillas definidas en `.clio/templates/` (ficha de personaje, escena, nota de investigación).
  - **Bandera `incluir_en_compilacion`:** atributo booleano en YAML + vista previa/compilación respetando qué hojas entran en el manuscrito final.

> #### 🛑 Checkpoint Manual de UI #2 (Cierre de Bloque II — Candidato `v1.1.0`)
> **Objetivo:** Validar el flujo completo de estructuración de manuscritos largos y edición masiva.
> **Guion de prueba manual:**
> 1. En Tablero de Corcho: probar clic derecho, menú `⋯`, secuencia sin arrastrar, cambio de estado (cinta de color), mover a otra carpeta y creación de tarjeta intermedia.
> 2. Probar Búsqueda y Reemplazo Global con Regex sobre `Scrivener` (42 documentos), verificando reversibilidad.
> 3. Probar Fusión de 2 hojas consecutivas, creación desde plantilla y compilación selectiva excluyendo notas de investigación.

---

### Bloque III — Vistas Especializadas y Entorno Multi-Vista (`v1.2.0`)

#### Etapa 12 (`v1.2.0`) — Vista de Esquema (*Outliner*), Modo Poesía y Múltiples Pestañas / Ventanas
- **Brechas resueltas:** `GAP-05` *(vistas especializadas de `menu bar`)*.
- **Deudas pagadas:** `DEBT-011`.
- **Objetivos observables (a especificar en Fase 1–3 al abrir Etapa 12):**
  - **Vista de Esquema (*Outliner*):** tabla jerárquica de hojas con columnas configurables (conteo de palabras, estado, etiquetas, fecha de modificación, inclusión en compilación) y edición en línea de metadatos.
  - **Modo Poesía:** entorno de composición con sangría francesa automática en versos largos, saltos de línea estrictos con `Enter` (doble `Enter` = nueva estrofa), alineación de estrofa (izquierda/centrado/escalonado) y contador discreto de estrofa, verso y sílabas en el margen.
  - **Pestañas / múltiples vistas del mismo proyecto:** abrir una ficha de referencia o capítulo en paralelo en pestañas o ventana secundaria sin conflictos de autoguardado.

> #### 🛑 Checkpoint Manual de UI #3 (Cierre de Bloque III — Release `v1.2.0`)
> **Objetivo:** Validar flujos de composición poética, Outliner tabular y multi-vista sincronizada antes de liberar `v1.2.0`.

---

## 3. Deuda Pospuesta Fuera de `v1.1` / `v1.2`

- **`DEBT-001` (Vistas verticales / móviles `< 1024px`):** Continúa diferida explícitamente conforme a [`docs/constitution.md §3.3`](constitution.md) y [`docs/debt-register.md`](debt-register.md) hasta consolidar el escritorio `v1.2.0`.

---

## 4. Tabla Maestra de Seguimiento

| Etapa | Bloque | Versión objetivo | Brechas (`GAP-*`) | Deudas (`DEBT-*`) | Especificación | Checkpoint UI | Estado |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Etapa 7** | Bloque I | `v1.1.0-alpha.1` | `GAP-01`, `GAP-02`, `GAP-07`, `GAP-08` | `DEBT-003` – `DEBT-006` | [`etapa-7/spec.md`](specs/etapa-7/spec.md) ✅ · [`plan.md`](specs/etapa-7/plan.md) ✅ · [`tasks.md`](specs/etapa-7/tasks.md) ✅ | **Checkpoint #1** | ✅ Cerrada ([iteration-7.md](reports/iteration-7.md)) |
| **Etapa 8** | Bloque I | `v1.1.0-alpha.2` | `GAP-09`, `GAP-10` | `DEBT-012` *(Pagada)* | [`etapa-8/spec.md`](specs/etapa-8/spec.md) ✅ · [`plan.md`](specs/etapa-8/plan.md) ✅ · [`tasks.md`](specs/etapa-8/tasks.md) ✅ | **Checkpoint #1** | ✅ Cerrada ([iteration-8.md](reports/iteration-8.md)) |
| **Etapa 9** | Bloque I | `v1.1.0-beta.1` | `GAP-03`, `GAP-04`, `GAP-05` | `DEBT-007`, `DEBT-008` *(Pagadas)* | [`etapa-9/spec.md`](specs/etapa-9/spec.md) ✅ · [`plan.md`](specs/etapa-9/plan.md) ✅ · [`tasks.md`](specs/etapa-9/tasks.md) ✅ | **Checkpoint #1** | ✅ Cerrada ([iteration-9.md](reports/iteration-9.md)) |
| **Etapa 10** | Bloque II | `v1.1.0-rc.1` | `GAP-06` | `DEBT-009` *(Pagada)* | [`etapa-10/spec.md`](specs/etapa-10/spec.md) ✅ · [`plan.md`](specs/etapa-10/plan.md) ✅ · [`tasks.md`](specs/etapa-10/tasks.md) ✅ | **Checkpoint #2** | ✅ Cerrada ([iteration-10.md](reports/iteration-10.md)) |
| **Etapa 11** | Bloque II | `v1.1.0` | `GAP-05` *(editorial)* | `DEBT-010` | `etapa-11/spec.md` *(por redactar)* | **Checkpoint #2** | ⚪ Planificada |
| **Etapa 12** | Bloque III | `v1.2.0` | `GAP-05` *(vistas)* | `DEBT-011` | `etapa-12/spec.md` *(por redactar)* | **Checkpoint #3** | ⚪ Planificada |
