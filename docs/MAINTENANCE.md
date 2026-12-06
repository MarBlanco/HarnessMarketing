# Mantenimiento

Guía para quien mantiene el repositorio. Es un proyecto abierto mantenido por una persona: no hay acuerdo de nivel de servicio.

## Antes de fusionar cualquier PR

1. `node scripts/verify-all.mjs --require-optional` en verde en una copia limpia (incluye gitleaks y `claude plugin validate --strict` por plugin).
2. CI en verde: `verify` (Linux y Windows), `secrets` y `validate-plugins`.
3. Revisión humana de lo que protege al usuario: `plugins/marketing-core/hooks/`, `scripts/`, `.github/`, `SECURITY.md` y `third-party.manifest.json` (ver `CODEOWNERS`).
4. Nada de datos reales: `scripts/check-public.mjs` lo comprueba, pero se mira también el diff a ojo.
5. Se fusiona solo con aprobación explícita de quien mantiene. Los commits directos a `main` no se aceptan.

## Rutinas

| Cuándo | Qué | Cómo |
|---|---|---|
| Cada semana | Actualizaciones de acciones de GitHub | Dependabot abre PR; revisar que el hash fijado corresponda a la versión y que CI pase |
| Cada trimestre | Datos de plataformas (límites, formatos, políticas) marcados «verificar cada trimestre» | Releer la documentación oficial, actualizar la fecha y el estado en `references/` |
| Cada trimestre | Versión de Claude Code fijada en `verify.yml` y de gitleaks | Subir la versión, correr `verify-all` y los evals |
| Al actualizar una fuente de terceros | Procedencia y licencia | `scripts/vendor.mjs` y `scripts/gen-third-party.mjs`; confirmar la licencia en el commit nuevo; repetir la revisión estática de `SECURITY.md` |
| Antes de cada versión | Evals contra un modelo | `node scripts/run-evals.mjs --max-cost-usd N` (requiere `claude auth login`); registrar el resultado en `docs/EVALS.md` |

## Qué no entra

Código GPL/AGPL, ELv2, CC-NC o sin licencia; datos de clientes reales; conexiones a servicios privados; publicación autónoma o gasto sin aprobación humana; plataformas fuera de alcance sin una decisión (ADR) previa.

## Versiones y cambios de diseño

Un cambio de diseño lleva un ADR en `docs/DECISIONS.md` (contexto, decisión, límites). Una versión nueva actualiza `harness.lock.json` y la versión de cada `plugin.json` tocado.

## Si se filtra una credencial

1. Revocarla en el proveedor (no alcanza con borrar el commit).
2. Quitarla del historial solo si hace falta; asumir que ya fue copiada.
3. Documentar el incidente y qué se cambió en el PR de corrección.
