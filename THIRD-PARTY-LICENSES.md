# Licencias de Terceros — Proyecto Clio

Este documento consolida las atribuciones y licencias de terceros reutilizados o adaptados en **Clio** tras la culminación de la Etapa 6 y el retiro definitivo de la carpeta semilla `neo/`.

---

## 1. NEO (Semilla Conceptual y Activos Reutilizados)

Clio parte de la semilla conceptual y de activos abiertos (fuentes OFL, 19 catálogos de idioma `locales/`, diccionarios Hunspell abiertos y referencia de reglas tipográficas) del proyecto **NEO** de Hugh Howey, publicado bajo licencia MIT:

- **Origen:** https://github.com/hughhowey/neo
- **Commit semilla de referencia:** `7366b41f5a21d90b049e0408f250a42da056c900`

```text
MIT License

Copyright (c) 2026 Hugh Howey

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

## 2. Diccionarios Ortográficos Hunspell Incluidos (`src-tauri/resources/dictionaries/`)

Los diccionarios empaquetados para `spellbook` conservan sus avisos y textos completos de licencia junto a cada paquete:

- **Danés (`da`):** `src-tauri/resources/dictionaries/da/` — MPL 1.1 / GPL / LGPL (`MPL-1.1.txt`, `NOTICE.txt`, `README_da_DK.txt`).
- **Húngaro (`hu`):** `src-tauri/resources/dictionaries/hu/` — MPL 2.0 (`MPL-2.0.txt`, `NOTICE.txt`, `README_hu_HU.txt`).
- **Ucraniano (`uk`):** `src-tauri/resources/dictionaries/uk/` — MPL 1.1 / GPL / LGPL (`MPL-1.1.txt`, `NOTICE.txt`, `README_uk_UA.txt`).
- **Español (`es`) e Inglés (`en`) base:** listas léxicas esenciales propias de Clio (licencia MIT) ejecutadas sobre `spellbook` (MIT/Apache-2.0), extensibles por el usuario mediante cualquier diccionario Hunspell `.aff`/`.dic`.

---

## 3. Fuentes Tipográficas (`src/assets/fonts/`)

Cada tipografía incluida en el estudio conserva su licencia abierta original (`SIL Open Font License 1.1` / `Apache 2.0`) en `src/assets/fonts/LICENSE-*.txt`:
- **iA Writer Quattro S**
- **Source Serif Pro**
- **IBM Plex Mono**
- **Inter Variable** (`@fontsource-variable/inter`)

---

## 4. Dependencias de Compilación

Las bibliotecas open-source declaradas en `package.json` (React 19, CodeMirror 6, Radix UI, Tailwind CSS, Zustand, dnd-kit, Lucide, Sonner, cmdk, etc.) y `src-tauri/Cargo.toml` (Tauri v2, `tauri-specta`, `tokio`, `serde`, `notify-debouncer-full`, `pulldown-cmark`, `zip`, `spellbook`, `quick-xml`, `similar`, `dashmap`, `trash`, etc.) se rigen por sus respectivas licencias MIT, Apache-2.0, BSD o ISC.
