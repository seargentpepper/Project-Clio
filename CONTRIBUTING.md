# Contribuir a Clio

Gracias por el interés. Clio sigue **Spec-Driven Development (SDD)**: no se escribe código sin especificación aprobada. Lee primero [AGENTS.md](./AGENTS.md), [docs/constitution.md](./docs/constitution.md) y [stacks/tauri.md](./stacks/tauri.md).

## Formas de ayudar

- **Reportar errores** o proponer ideas abriendo un Issue (usa las plantillas de `.github/ISSUE_TEMPLATE/`).
- **Traducciones:** los catálogos de idioma viven en `src/i18n/`.
- **Pruebas y documentación:** correcciones y casos borde son bienvenidos.
- **Código:** respetar el flujo SDD definido en [AGENTS.md](./AGENTS.md).

## Flujo de trabajo

1. Abre un Issue y espera confirmación de alcance antes de programar.
2. Haz un fork y crea una rama: `feat/etapa-1-nombre` o `fix/descripcion`.
3. Implementa con TDD: primero la prueba que falla (RED), luego el código (GREEN), luego refactor.
4. Ejecuta todas las verificaciones (ver abajo).
5. Abre un Pull Request que enlace el Issue y la tarea (`T-NNN`) y los requisitos (`REQ-NNN`) que cubre.

## Verificación obligatoria

```bash
npm run typecheck && npm test && npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml --check
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml
```

## Reglas innegociables

- Prohibido `unwrap()`, `expect()` y `panic!()` en comandos IPC de Rust.
- Prohibido llamar `invoke()` fuera de `src/ipc/` o `src/bridge/`.
- Todo `TODO`, `FIXME` o suposición se registra en [docs/debt-register.md](./docs/debt-register.md).
- Todo bloque `unsafe` se registra en [docs/unsafe-register.md](./docs/unsafe-register.md).
- Ninguna escritura de texto del autor puede ser no atómica.
- Los contratos IPC se actualizan en [docs/contracts/ipc.md](./docs/contracts/ipc.md) en el mismo PR.

## Commits

Usa [Conventional Commits](https://www.conventionalcommits.org/es/): `feat:`, `fix:`, `docs:`, `test:`, `refactor:`, `chore:`.

## Licencia

Al contribuir aceptas que tu aportación se publique bajo la licencia [MIT](./LICENSE) del proyecto.
