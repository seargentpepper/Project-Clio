# Informe de Validación — Iteración 0 (Etapa 0)

- **Fecha:** 2026-11-29
- **Spec auditada:** [docs/specs/etapa-0/spec.md](../specs/etapa-0/spec.md)
- **Plan auditado:** [docs/specs/etapa-0/plan.md](../specs/etapa-0/plan.md)
- **Tareas ejecutadas:** [docs/specs/etapa-0/tasks.md](../specs/etapa-0/tasks.md) (`T-001` → `T-014` bajo ciclo estricto `RED → GREEN → REFACTOR`)

---

## 1. Auditoría Requisito por Requisito (Fase 7.1)

| REQ | Criterio de aceptación (`spec.md`) | Test / Evidencia | Estado | Observaciones |
| :--- | :--- | :--- | :--- | :--- |
| `REQ-001` | `AC-001`: Arranque interactivo hidratado `< 500 ms` y cero llamadas síncronas bloqueantes. | `tests::bootstrap_returns_hydrated_payload_under_budget` + `e2e/stage0-shell.spec.ts` | ✅ | Backend resuelve `< 5 ms`; hidratación E2E verificada `< 500 ms`. |
| `REQ-002` | `AC-002`: Imposibilidad `< 1024 × 640 px` y cero rupturas/overflow en `1024`, `1440` y `1920 px`. | `tests::tauri_config_enforces_min_1024x640_and_frameless` + `e2e/stage0-shell.spec.ts` | ✅ | Vistas móviles diferidas formalmente en `DEBT-001`. |
| `REQ-003` | `AC-003`: Barra superior de `44 px`, separación `1 px` y arrastre/maximizado en zonas libres. | `src/__tests__/titlebar-geometry.test.tsx` + `e2e/stage0-shell.spec.ts` | ✅ | Botones interactivos excluidos del arrastre (`R-01`). |
| `REQ-004` | `AC-004`: Tres controles en extremo derecho y cero semáforo izquierdo en Windows y Linux. | `src/__tests__/titlebar-win-linux.test.tsx` (`windows`, `linux`) | ✅ | — |
| `REQ-005` | `AC-005`: En `macos`, semáforo izquierdo activo y cero controles derechos duplicados. | `src/__tests__/titlebar-macos.test.tsx` | ✅ | — |
| `REQ-006` | `AC-006`: Respuesta inmediata (`< 16 ms`) ante clic y `Ctrl/Cmd+1/2/4` en teclados internacionales. | `src/__tests__/panel-toggles.test.tsx` | ✅ | Paneles memoizados (`React.memo`) + `hidden` preservando scroll; AZERTY/Dvorak/Cirílico cubiertos. |
| `REQ-007` | `AC-007`: Colapso completo al entrar en Modo Concentración y restauración exacta al salir. | `src/__tests__/concentration-mode.test.tsx` | ✅ | Preserva `previous_panels` asimétricos. |
| `REQ-008` | `AC-008`: Apertura con `Ctrl/Cmd+K`, filtrado instantáneo, flechas/`Enter`/`Escape` y ejecución. | `src/__tests__/command-palette.test.tsx` | ✅ | Construido sobre `cmdk` + `@radix-ui/react-dialog`. |
| `REQ-009` | `AC-009`: Cambio instantáneo `Light`/`Paper`/`Night` sin recarga, cero emojis y `tabular-nums`. | `src/__tests__/tokens-and-themes.test.tsx` | ✅ | Sin `#000000` puro ni animaciones de odómetro. |
| `REQ-010` | `AC-010`: 19 catálogos operativos, cadena `regional → base → en` y cambio en caliente. | `src/__tests__/i18n.test.ts` | ✅ | 19 catálogos migrados desde `neo/locales/` a `clio/src/i18n/locales/`. |
| `REQ-011` | `AC-011`: Persistencia atómica tras cierre y reapertura para tema, idioma, paneles y geometría. | `tests::settings_store_persists_and_reloads_theme_locale_and_layout_atomically` | ✅ | `NamedTempFile` + `sync_all` + `.bak` + `tauri-plugin-window-state`. |
| `REQ-012` | `AC-012`: Arranque silencioso con defaults ante archivo inexistente o corrupto y cero pánicos. | `services::settings_store::tests::settings_store_recovers_silently_from_missing_or_corrupt_json_and_uses_bak_when_valid` | ✅ | Restaura desde `.bak` cuando existe y es válido. |
| `REQ-013` | `AC-013`: Ante fallo de escritura, estado en sesión se conserva y aparece un único aviso descartable. | `src/__tests__/settings-error-toast.test.tsx` | ✅ | Notificación traducida vía `sonner`. |

---

## 2. Suite Técnica Completa (Fase 7.2)

- [x] `cargo test --manifest-path clio/src-tauri/Cargo.toml --lib`: **4 passed; 0 failed**.
- [x] `cargo clippy --manifest-path clio/src-tauri/Cargo.toml --all-targets -- -D warnings`: **0 advertencias / 0 errores**.
- [x] `cargo fmt --manifest-path clio/src-tauri/Cargo.toml -- --check`: **0 diferencias**.
- [x] Tests de frontend (`vitest@5.1.2`) y `tsc -b`: **9 suites / 10 tests en verde, 0 errores TS**.
- [x] Test E2E (`playwright` sobre Chrome local contra bundle de producción): **1 passed (`1024×640`, `1440×900`, `1920×1080`)**.
- [x] `npm audit` (producción y desarrollo): **0 vulnerabilidades** (`found 0 vulnerabilities`).
- [x] Build de producción Windows (`npm run build` + `cargo build --release`): **compilado sin errores**.

---

## 3. Auditorías Transversales Tauri + Auto-Auditoría `UI-Skills` (Fase 7.3)

| Auditoría | Resultado | Evidencia |
| :--- | :--- | :--- |
| **Contratos IPC (`docs/contracts/ipc.md`)** | ✅ Pasa | `app_bootstrap` (`v1`) y `settings_update` (`v1`) coinciden 1:1 con `commands/app.rs`; 0 comandos huérfanos. |
| **Capabilities (`capabilities/default.json`)** | ✅ Pasa | `allow-app-bootstrap` y `allow-settings-update` declarados en `build.rs` y autorizados en `default.json`. |
| **Paridad de tipos (`tauri-specta`)** | ✅ Pasa | `clio/src/ipc/bindings.ts` autogenerado y validado contra `tsc -b` sin edición manual. |
| **Frontera Frontend (`clioBridge.ts`)** | ✅ Pasa | `0` importaciones de `@tauri-apps/api` fuera de `clio/src/bridge/` y `clio/src/ipc/`. |
| **Registro `unsafe` (`docs/unsafe-register.md`)** | ✅ Pasa | `0` bloques `unsafe` en `clio/src-tauri/src/`. |
| **Bloqueos en `async` y `unwrap` en comandos** | ✅ Pasa | `0` llamadas a `block_on`, `std::fs::`, `sleep`, `unwrap`, `expect` o `panic!` en `commands/`. I/O aislado en `spawn_blocking`. |
| **Deuda / `TODO` (`docs/debt-register.md`)** | ✅ Pasa | `0` comentarios `TODO`/`FIXME` en código; `DEBT-001` y `DEBT-002` registradas explícitamente. |
| **UI-Skills Fase 5 (Anti-Slop Gate)** | ✅ Pasa | Tokens propios overrides aplicados, 1 único acento `#0A84FF` + anillo SVG, `tabular-nums` sin giro, `cmdk` y `sonner` integrados sin hacks caseros. |

---

## 4. Gate de Cierre y Retiro de `neo/` (Fase 7.4 + Fase 8)

- [x] Tabla de auditoría con 13/13 requisitos en ✅ (0 ❌, 0 ⚠️ nuevos).
- [x] Suite técnica y auditorías transversales aprobadas.
- [x] Commit origen de `neo/` (`7366b41f5a21d90b049e0408f250a42da056c900`) preservado en `CHANGELOG.md` y `neo/.git` desacoplado.
- [x] **Lote 0** de [docs/neo-retirement.md](../neo-retirement.md) ejecutado y verificado re-ejecutando `cargo test` + `vitest` + `playwright` en verde tras el borrado.
