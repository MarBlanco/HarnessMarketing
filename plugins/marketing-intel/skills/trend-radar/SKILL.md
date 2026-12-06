---
name: trend-radar
description: Detectar tendencias emergentes por nicho y plataforma a partir de varias extracciones del catálogo, distinguiendo las verificadas (con volumen, variedad de canales y crecimiento medido) de las señales preliminares. Usar para decidir si vale la pena subirse a un tema, al planificar un calendario o al revisar qué se mueve en el nicho. Una sola extracción nunca prueba una tendencia.
---

# Trend radar

Una tendencia es un tema que crece en varios canales a lo largo del tiempo. Un video que anda bien no lo es.

## Reglas de clasificación (umbrales, hipótesis a calibrar)

Una señal pasa de `preliminar` a `verificada` solo si, en la última extracción:

- hay al menos 5 videos del tema publicados dentro de la ventana (14 días por defecto),
- de al menos 3 canales distintos,
- y hay más videos que en la extracción anterior, con al menos 2 extracciones en total.

Si falta algo, queda `preliminar` y la razón dice qué falta.

## Proceso

1. **Extracciones.** Hacen falta al menos dos búsquedas del mismo tema separadas en el tiempo (`viral-finder`). Pedí otra si hay una sola.
2. **Detectá.** `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs trends --term "<tema o hashtag>" --platform youtube --region AR --niche "<nicho>" --root .`
3. **Presentá.** Para cada señal: estado, razón, videos y canales que la respaldan, y fecha de cada extracción.
4. **Actuá con cuidado.** Una señal preliminar se vigila; una verificada se evalúa contra la marca. Que algo sea tendencia no significa que le convenga al cliente.
5. Guardá las señales de interés en `tenants/<cliente>/intel/trends.jsonl` (validadas contra `schemas/trend-signal.schema.json`).

## Reglas

- Nunca se llama «tendencia» a algo preliminar sin decirlo.
- Un tema asociado a un hecho sensible, una tragedia o una disputa no se propone como oportunidad sin revisión humana.
- Los datos de YouTube caducan a los 30 días: una tendencia larga se documenta con análisis propios, no con copias de las métricas.
- Sin dato regional, no se afirma que algo sea tendencia en un país.

## Skills de oficio

- `marketing-social-craft:trend-jacking`
- `marketing-social-craft:seasonal-and-moment-marketing`
