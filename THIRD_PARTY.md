# Material de terceros

Todo lo listado es copia **byte a byte, sin modificar** del commit indicado. El detalle (archivo, hash sha256, archivo de licencia) está en `third-party.manifest.json` y lo verifica `scripts/check-consistency.mjs`. Cada plugin conserva el texto de la licencia en `LICENSE` o `licenses/`. Este archivo se regenera con `scripts/gen-third-party.mjs`.

| Plugin | Fuente | Licencia | Copyright | Commit | Unidades | Archivos |
|---|---|---|---|---|---|---|
| marketing-social-craft | social-media-skills/skills | MIT | Frank Heijdenrijk | `6e30eeb2f673` | 106 | 644 |
| marketing-sales | anthropics/knowledge-work-plugins | Apache-2.0 | Anthropic, PBC (según el repositorio de origen) | `93a4bd1e3f6d` | 55 | 55 |
| marketing-sales | anthropics/knowledge-work-plugins | MIT | Tribe AI | `93a4bd1e3f6d` | 11 | 17 |
| marketing-smb | anthropics/knowledge-work-plugins | Apache-2.0 | Anthropic, PBC (según el repositorio de origen) | `93a4bd1e3f6d` | 20 | 99 |
| marketing-sales | grayskripko/marketing-skills (plugins/marketing-psychology) | MIT | Sergey Skripko | `887b162a5756` | 5 | 37 |
| marketing-research | harness-propio-del-autor (copia de trabajo sobre 4165563e574e16ad800b2c830f7b9c92f70b106c) | Apache-2.0 (propio; terceros internos con su licencia en el árbol) | Martin Blanco | `4165563e574e` | 1 | 19 |
| marketing-web | harness-propio-del-autor (copia de trabajo sobre 4165563e574e16ad800b2c830f7b9c92f70b106c) | Apache-2.0 (propio; terceros internos con su licencia en el árbol) | Martin Blanco | `4165563e574e` | 10 | 47 |
| marketing-core | harness-propio-del-autor (copia de trabajo sobre 4165563e574e16ad800b2c830f7b9c92f70b106c) | Apache-2.0 (propio; terceros internos con su licencia en el árbol) | Martin Blanco | `4165563e574e` | 1 | 1 |
| marketing-research | anthropics/knowledge-work-plugins | Apache-2.0 | Anthropic, PBC (según el repositorio de origen) | `93a4bd1e3f6d` | 5 | 5 |

Notas:
- «harness-propio-del-autor» es el harness del propio autor (Apache-2.0). Dentro de sus plugins hay material de terceros que conserva su LICENSE y su SOURCE.md en el árbol (por ejemplo skills de Anthropic bajo Apache-2.0 y skills MIT de otros autores). La copia es de la carpeta de trabajo sobre el commit indicado, que tenía cambios sin confirmar; por eso el hash por archivo es la referencia exacta.
- No se incorporaron los archivos `.mcp.json` de terceros (instalarían conectores) ni skills fuera del alcance de redes sociales (CRM, reuniones, pronóstico, SEO web general, desarrollo de software).

## Cambios locales

Ninguno sobre los archivos copiados.

## Material solo estudiado como referencia de patrones (sin copia)

| Proyecto | Licencia | Uso |
|---|---|---|
| marcosmodly/marketing-skill | MIT | Patrón de evals de honestidad y de disparo; confirmación previa a publicar |
| cgallic/kai-cmo-harness | MIT en `harness/`, `knowledge/`, `docs/`, `plugins/`, `scripts/quality_gates/`; ELv2 en el resto | Ideas de contratos por formato y de finalización con evidencia |
| brainbytes-dev/everything-claude-marketing | MIT | Mapa de roles de marketing |
