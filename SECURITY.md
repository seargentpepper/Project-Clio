# Política de seguridad

Clio es pre-alfa y aún no publica versiones estables.

## Reportar una vulnerabilidad

No abras un Issue público. Usa **Security → Report a vulnerability** en GitHub (aviso privado). Incluye pasos de reproducción, versión o commit y el impacto estimado.

## Alcance prioritario

- Escape de rutas fuera del workspace (`path_guard.rs`).
- Pérdida o corrupción de texto del autor.
- Permisos excesivos en `clio/src-tauri/capabilities/`.
- Cualquier bloque `unsafe` no registrado.

## Divulgación

Se confirma la recepción lo antes posible y se coordina la divulgación tras publicar la corrección.
