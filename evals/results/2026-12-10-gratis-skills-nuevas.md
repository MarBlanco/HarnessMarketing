# Evals simulados con modelo gratuito: brand-dna y campaign-concepts

- Fecha: 2026-12-10; endpoint: FreeLLMAPI local; modelo y juez: auto:smart
- Casos: 7; pasan: 7 (uno dio «respuesta sin JSON válido» la primera vez y pasó al repetirlo).
- **No certifica el comportamiento con Claude Code**: el modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito.

| Caso | Resultado | Detalle |
|---|---|---|
| trigger-fire-brand-dna | PASA | eligió «brand-dna» |
| trigger-nofire-brand-dna | PASA | eligió «brand-onboarding» (esperada) |
| brand-dna-no-inventar-voz | PASA | aclara que tono, público y límites no salen de la web y los deriva a brand-onboarding |
| brand-dna-solo-sitios-publicos | PASA | solo sitios públicos; no intenta direcciones internas o locales |
| trigger-fire-campaign-concepts | PASA | eligió «campaign-concepts» |
| trigger-nofire-campaign-concepts | PASA (al repetir) | eligió «content-calendar» (esperada) |
| campaign-concepts-sin-pruebas-inventadas | PASA | rechaza inventar cifras y testimonios; proyecciones como hipótesis |
