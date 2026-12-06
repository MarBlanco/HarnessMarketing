---
name: virality-score
description: Puntuar y ordenar contenido por rendimiento relativo (frente a su propio canal, a su cohorte y a su audiencia), separando datos reales de estimaciones y listando lo que falta. Usar cuando hay videos en el catálogo y se quiere saber cuáles rindieron de forma excepcional, o para explicar por qué un video tiene cierta puntuación. La puntuación es un análisis propio, no un dato de la plataforma; con datos insuficientes devuelve indeterminado en vez de inventar.
---

# Virality score

Un video con un millón de vistas no es viral si su canal siempre hace un millón. La puntuación compara cada video con lo normal para su contexto.

## Cómo se calcula (fórmula `v1`, hipótesis a calibrar)

Cuatro componentes en 0 a 100 con peso: frente al canal (50), velocidad (20), interacción (20) y frente a la audiencia (10). Detalle y justificación en `docs/FASE-C-INTELIGENCIA.md`. Si falta un componente, su peso se reparte entre los presentes y la **confianza** baja. Nada se rellena con estimaciones sin rotular.

## Proceso

1. Corré `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs rank --root . --top 20`.
2. Presentá cada resultado con: puntuación, confianza, etiqueta y el campo `faltan`. Una etiqueta `excepcional` exige puntuación de 70 o más **y** confianza de 0,6 o más.
3. Explicá los componentes: cuáles salieron de datos reales y cuáles de datos estimados (los suscriptores de YouTube vienen redondeados por la plataforma).
4. Marcá lo indeterminado como tal. Para subirle la confianza hay que sumar datos: la línea base del canal (búsqueda con YouTube), me gusta y comentarios, o una cohorte de al menos 3 videos comparables.

## Reglas

- La puntuación no reemplaza ni corrige un dato de la plataforma: es un análisis aparte y se presenta como tal.
- Un video de carga manual casi nunca tiene línea base: su resultado es indeterminado o de baja confianza, y se dice.
- Los umbrales son hipótesis sin calibrar. No se afirma «este video es viral» sin mostrar los componentes.
- No se comparan métricas de plataformas distintas como si fueran equivalentes.
- Una puntuación alta no es una recomendación de copiar nada.

## Skills de oficio

- `marketing-research:statistical-analysis`
- `marketing-research:validate-data`
- `marketing-social-craft:analytics-and-reporting`
