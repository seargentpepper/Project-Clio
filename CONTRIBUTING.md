# Contribuir a Clio

Gracias por el interés. Clio sigue **Spec-Driven Development (SDD)**: no se escribe código sin especificación aprobada. Lee primero [AGENTS.md](./AGENTS.md), [docs/constitution.md](./docs/constitution.md) y [stacks/tauri.md](./stacks/tauri.md).

## Formas de ayudar

- **Reportar errores** o proponer ideas abriendo un Issue (usa las plantillas de `.github/ISSUE_TEMPLATE/`).
- **Traducciones:** los catálogos de idioma viven en `clio/src/i18n/`.
- **Pruebas y documentación:** correcciones y casos borde son bienvenidos.
- **Código:** solo para tareas de `docs/specs/etapa-{N}/tasks.md` de la etapa en curso (hoy, Etapa 1).

## Flujo de trabajo

1. Abre un Issue y espera confirmación de alcance antes de programar.
2. Haz un fork y crea una rama: `feat/etapa-1-nombre` o `fix/descripcion`.
3. Implementa con TDD: primero la prueba que falla (RED), luego el código (GREEN), luego refactor.
4. Ejecuta todas las verificaciones (ver abajo).
5. Abre un Pull Request que enlace el Issue y la tarea (`T-NNN`) y los requisitos (`REQ-NNN`) que cubre.

## Verificación obligatoria

```bash
cd clio
npm run typecheck && npm test && npm run test:e2e
cd src-tauri
cargo fmt --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

## Reglas innegociables

- No edites `neo/`; es código legado en retiro ([docs/neo-retirement.md](./docs/neo-retirement.md)).
- Prohibido `unwrap()`, `expect()` y `panic!()` en comandos IPC de Rust.
- Prohibido llamar `invoke()` fuera de `clio/src/ipc/` o `clio/src/bridge/`.
- Todo `TODO`, `FIXME` o suposición se registra en [docs/debt-register.md](./docs/debt-register.md).
- Todo bloque `unsafe` se registra en [docs/unsafe-register.md](./docs/unsafe-register.md).
- Ninguna escritura de texto del autor puede ser no atómica.
- Los contratos IPC se actualizan en [docs/contracts/ipc.md](./docs/contracts/ipc.md) en el mismo PR.

## Commits

Usa [Conventional Commits](https://www.conventionalcommits.org/es/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.

## Licencia

Al contribuir aceptas que tu aportación se publique bajo la licencia [MIT](./LICENSE) del proyecto.
