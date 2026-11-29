# Proyecto Clio — Arquitectura y Visión del Producto

> **Estado:** Núcleo completado (`v1.0.0-stage6`). La aplicación nativa reside en la raíz del repositorio ([`src-tauri/`](src-tauri/) y [`src/`](src/)); la carpeta semilla original `neo/` fue retirada tras completar la transición.

---

## 1. Qué es Clio

**Clio** es un estudio de escritura local, gratuito, de código abierto y multiplataforma (**Windows**, **macOS** y **Linux**), diseñado para escritores de ficción, ensayistas, redactores técnicos e investigadores académicos que necesitan escribir proyectos largos en archivos planos sin depender de la nube ni de formatos cerrados.

### NEO como punto de partida
Clio nace tomando como semilla conceptual y estética el proyecto **NEO** (Hugh Howey, licencia MIT):
- **Escritura sin interrupciones:** cero alertas invasivas ni subrayados rojos mientras se redacta (la revisión ortográfica ocurre únicamente bajo demanda con `F7`), con controles que se atenúan al teclear.
- **Microtipografía cuidada:** comillas tipográficas según idioma, rayas/guiones inteligentes, modo máquina de escribir, modo enfoque por párrafo u oración y tipografías abiertas heredadas de NEO (`src/assets/fonts/`), junto a sus 19 catálogos de idioma y diccionarios Hunspell abiertos (`da`, `hu`, `uk`).
- **Ninguna palabra se pierde jamás:** escrituras atómicas con `sync_all`, protección ante conflictos externos creando copias hermanas sin sobrescribir, papelera del sistema operativo, instantáneas diferenciales (*Snapshots*), bandeja de descartes (*Darlings*) y respaldos `.zip` automáticos diarios.

A partir de esa base, Clio reemplaza la arquitectura Electron/HTML de documento único por una aplicación nativa en **Tauri v2 + Rust** y **React 19 + CodeMirror 6** organizada sobre carpetas reales de **Markdown + YAML**.

---

## 2. Capacidades Actuales (`v1.0.0`)

1. **Biblioteca real de carpetas `.md` + YAML (`src-tauri/`):**
   - Cada documento es un archivo Markdown estándar con cabecera YAML aislada del editor (`serde_yml` + `pulldown-cmark`) para que el autor no rompa metadatos al escribir.
   - Orden manual por carpeta mediante `.order.json`, seriación persistente, filtros inteligentes combinables, vigilancia en vivo con `notify` (con huellas *Write Fingerprints* para evitar recargas sobre el cursor) y detección de *placeholders* en la nube (OneDrive / iCloud).
2. **Espacio de trabajo modular (`src/`):**
   - Barra superior unificada de 44 px, paleta de comandos (`Ctrl/Cmd+K`), tres columnas colapsables y redimensionables (**Biblioteca** `Ctrl+1`, **Lista de Hojas** `Ctrl+2`, **Editor**), **Modo Concentración** (`Ctrl+3`), **Inspector derecho** de 4 pestañas (`Ctrl+4`: metas/estadísticas, propiedades YAML, notas y *Snapshots*) y **Estantería visual (*Bookshelf*)** con portadas deterministas.
   - **Tablero de Corcho** por sinopsis, **Editor Dividido** (`Ctrl+\`), **Modo *Glue*** para editar capítulos separados de forma continua en un solo flujo, división en el cursor (`Ctrl+Shift+S`) y zoom independiente para texto del editor (`Ctrl++`/`-`/`0`) e interfaz.
3. **Motor editorial local desacoplado (`Ctrl/Cmd+6`):**
   - Previsualización en vivo y exportación local atómica a **PDF** (A4, Letter, Legal, Executive y cortes KDP `5×8`–`6×9`), **EPUB 3**, **DOCX** (OpenXML nativo y uso automático de `pandoc` si está instalado), **HTML** (documento o fragmento), **RTF**, **Markdown / `.textbundle` / `.textpack`** y texto plano, con resolución de citas `.bib` en **APA 7**, **MLA** y **Chicago**.
4. **Servicios locales perezosos y migración:**
   - **Ortografía bajo demanda (`F7`):** motor Hunspell puro en Rust (`spellbook`) que no consume memoria hasta solicitarse, ignora bloques de código, URLs y citas `[@clave]`, e incluye diccionario personal persistente.
   - **Respaldos `.zip`:** copia diaria silenciosa (rotación de 14 días) y respaldo manual omitiendo sin bloqueo archivos solo en la nube.
   - **Migración e importación:** migrador no destructivo de bibliotecas heredadas de NEO (`.md` + YAML + notas + *Darlings* en una carpeta nueva) e importador de `.docx`, `.txt` (UTF-8 / UTF-16 / Windows-1252) y `.md` con separación automática de capítulos.

---

## 3. Arquitectura Técnica

| Capa | Ubicación | Tecnología y responsabilidad |
| :--- | :--- | :--- |
| **Backend Nativo** | [`src-tauri/`](src-tauri/) | **Tauri v2 + Rust** (`tokio`, `dashmap`, `notify`, `pulldown-cmark`, `serde_yml`, `zip`, `spellbook`, `quick-xml`, `similar`, `trash`). Posee la verdad del disco, indexado concurrente y exportación. |
| **Frontera IPC** | [`src-tauri/src/commands/`](src-tauri/src/commands/) ↔ [`src/bridge/clioBridge.ts`](src/bridge/clioBridge.ts) | 41 comandos `v1` y 4 eventos tipados con **`tauri-specta`** (`bindings.ts`). Todo error cruza serializado como `AppError`. |
| **Interfaz Declarativa** | [`src/`](src/) | **React 19 + TypeScript + Tailwind CSS v4 + Zustand**, con Radix UI, `cmdk`, `sonner`, `@dnd-kit` y `@tanstack/react-virtual` (alcance Desktop / Tablet Horizontal `>= 1024px`, `DEBT-001`). |
| **Lienzo de Escritura** | [`src/editor/`](src/editor/) | **CodeMirror 6** aislado en contenedor imperativo con extensiones modulares (`Compartment`) para *Markdown XL*, tipografía inteligente por idioma, *Typewriter*, *Focus Mode*, búsqueda, Vim y marcas temporales de ortografía. |

---

## 4. Referencias del Repositorio

- Visión general e inicio rápido: [README.md](README.md)
- Contratos de estado y frontera IPC: [docs/contracts/state.md](docs/contracts/state.md) · [docs/contracts/ipc.md](docs/contracts/ipc.md)
- Taxonomía de errores, deuda y retiro de `neo/`: [docs/error-taxonomy.md](docs/error-taxonomy.md) · [docs/debt-register.md](docs/debt-register.md) · [docs/neo-retirement.md](docs/neo-retirement.md)
- Informes de verificación y licencias: [CHANGELOG.md](CHANGELOG.md) · [THIRD-PARTY-LICENSES.md](THIRD-PARTY-LICENSES.md)
