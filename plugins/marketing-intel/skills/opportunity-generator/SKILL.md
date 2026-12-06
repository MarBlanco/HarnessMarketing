---
name: opportunity-generator
description: Convertir investigaciones (videos puntuados, análisis, competidores, tendencias) en oportunidades de contenido originales para un cliente - ideas, guiones y campañas adaptadas a su marca, con cambios concretos respecto de lo que inspiró cada idea y el gate de originalidad M8. Usar después de analizar contenido de referencia, al armar un plan de contenido o una campaña. Entrega propuestas para revisar; nada se produce ni se publica sin aprobación humana.
---

# Opportunity generator

La oportunidad no es «hacer lo mismo que le fue bien a otro». Es entender el mecanismo y construir algo que solo esta marca puede decir.

## Antes de empezar

1. `tenants/<cliente>/brand.json` (voz, público, límites, idioma) y `tenants/<cliente>/estrategia.md` si existe.
2. La investigación: análisis (`video-analysis`), señales (`trend-radar`), huecos (`competitor-radar`).
3. Una sola marca por vez. No se usa información de un cliente para otro.

## Proceso

1. **Elegí qué aprovechar.** Un mecanismo por oportunidad (por ejemplo: el gancho de pregunta, la estructura en tres pasos, el formato de comparación). No un video entero.
2. **Escribí la oportunidad** y validala contra `schemas/opportunity.schema.json`: idea, formato y plataforma, adaptación a la marca, qué videos la inspiraron (`basedOn`) y **qué cambia** respecto de ellos (`originality.changes`, al menos un cambio concreto).
3. **Riesgo de similitud.** Estimalo honestamente: `baja`, `media` o `alta`. Si es alta, se rehace antes de seguir.
4. **Gate M8.** Pasá la oportunidad al agente `originality-reviewer`, que no la escribió. Hasta que apruebe, `m8` queda `pendiente`.
5. **Producción.** Una oportunidad aprobada por M8 y por una persona pasa a `marketing-social:content-pipeline` (que aplica M1 a M7). Esta skill no redacta la pieza final ni la publica.
6. **Guardá** en `tenants/<cliente>/intel/opportunities/<id>.json`. `requiresHumanReview` es siempre `true`.

## Campañas

Una campaña es un conjunto de oportunidades con un objetivo medible. Para su plan usá `marketing-sales:campaign-plan`; cada pieza igual pasa por su propio M8 y su propia aprobación.

## Reglas

- La inspiración se declara. El texto, el guion y la estructura reconocible de un tercero no se reutilizan.
- No se imita a una persona real ni se la menciona como si respaldara a la marca.
- Una afirmación o cifra que se tome de un video no se repite sin su propia fuente (M2).
- El perfil de otro cliente no se consulta: cada marca es independiente.

## Skills de oficio

- `marketing-social-craft:idea-generation-and-ideation`
- `marketing-social-craft:hook-writer`
- `marketing-social-craft:short-form-video-script`
- `marketing-social:content-pipeline`
- `marketing-sales:campaign-plan`
