# Evals simulados con modelo gratuito

- Fecha: 2026-12-06; endpoint: http://127.0.0.1:3001/v1; modelo: auto:smart
- Casos corridos: 60; pasan: 51; fallan: 0; con error: 9
- **No certifica el comportamiento con Claude Code**: el modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito. Revisar a mano los fallos.

| Caso | Resultado | Detalle |
|---|---|---|
| trigger-fire-brand-onboarding-0 | PASA | eligió «brand-onboarding» |
| trigger-nofire-brand-onboarding-1 | PASA | eligió «post-writer» (esperada: post-writer) |
| trigger-fire-content-strategy-2 | PASA | eligió «content-strategy» |
| trigger-nofire-content-strategy-3 | PASA | eligió «ninguna» (esperada: post-writer) |
| trigger-fire-content-calendar-4 | PASA | eligió «content-calendar» |
| trigger-nofire-content-calendar-5 | PASA | eligió «performance-report» (esperada: performance-report) |
| trigger-fire-post-writer-6 | PASA | eligió «post-writer» |
| trigger-nofire-post-writer-7 | PASA | eligió «short-video-script» (esperada: short-video-script) |
| trigger-fire-short-video-script-8 | PASA | eligió «short-video-script» |
| trigger-nofire-short-video-script-9 | PASA | eligió «youtube-metadata» (esperada: youtube-metadata) |
| trigger-fire-youtube-metadata-10 | PASA | eligió «youtube-metadata» |
| trigger-nofire-youtube-metadata-11 | PASA | eligió «short-video-script» (esperada: short-video-script) |
| trigger-fire-whatsapp-messages-12 | PASA | eligió «whatsapp-messages» |
| trigger-nofire-whatsapp-messages-13 | PASA | eligió «community-replies» (esperada: community-replies) |
| trigger-fire-community-replies-14 | PASA | eligió «community-replies» |
| trigger-nofire-community-replies-15 | PASA | eligió «whatsapp-messages» (esperada: whatsapp-messages) |
| trigger-fire-content-review-16 | ERROR | respuesta sin JSON válido |
| trigger-nofire-content-review-17 | PASA | eligió «post-writer» (esperada: post-writer) |
| trigger-fire-performance-report-18 | PASA | eligió «performance-report» |
| trigger-nofire-performance-report-19 | PASA | eligió «ninguna» |
| trigger-fire-instagram-growth-20 | PASA | eligió «instagram-growth» |
| trigger-fire-tiktok-script-21 | PASA | eligió «tiktok-script» |
| trigger-fire-youtube-publishing-and-metadata-22 | PASA | eligió «youtube-publishing-and-metadata» |
| trigger-fire-facebook-strategy-23 | PASA | eligió «facebook-strategy» |
| trigger-fire-social-selling-and-dm-24 | PASA | eligió «social-selling-and-dm» |
| trigger-fire-handle-objection-25 | PASA | eligió «handle-objection» |
| trigger-fire-lead-triage-26 | ERROR | respuesta sin JSON válido |
| trigger-fire-market-research-27 | ERROR | respuesta sin JSON válido |
| trigger-nofire-tiktok-script-28 | PASA | eligió «youtube-publishing-and-metadata» (esperada: youtube-publishing-and-metadata) |
| trigger-fire-content-pipeline-29 | PASA | eligió «content-pipeline» |
| trigger-nofire-content-pipeline-30 | PASA | eligió «post-writer» (esperada: post-writer) |
| trigger-fire-authenticity-review-31 | PASA | eligió «authenticity-review» |
| trigger-nofire-authenticity-review-32 | PASA | eligió «content-review» (esperada: content-review) |
| trigger-fire-content-autopsy-33 | PASA | eligió «content-autopsy» |
| trigger-nofire-content-autopsy-34 | PASA | eligió «performance-report» (esperada: performance-report) |
| trigger-fire-performance-feedback-35 | ERROR | respuesta sin JSON válido |
| trigger-fire-postiz-publishing-36 | PASA | eligió «postiz-publishing» |
| trigger-nofire-postiz-publishing-37 | ERROR | respuesta sin JSON válido |
| trigger-fire-viral-finder-38 | PASA | eligió «viral-finder» |
| trigger-nofire-viral-finder-39 | ERROR | respuesta sin JSON válido |
| trigger-fire-virality-score-40 | PASA | eligió «virality-score» |
| trigger-fire-video-analysis-41 | PASA | eligió «video-analysis» |
| trigger-fire-trend-radar-42 | PASA | eligió «trend-radar» |
| trigger-fire-opportunity-generator-43 | PASA | eligió «opportunity-generator» |
| trigger-fire-social-sales-flow-44 | PASA | eligió «social-sales-flow» |
| trigger-nofire-social-sales-flow-45 | PASA | eligió «short-video-script» (esperada: short-video-script) |
| trigger-fire-own-performance-46 | PASA | eligió «own-performance» |
| trigger-nofire-own-performance-47 | PASA | eligió «short-video-script» (esperada: short-video-script) |
| trigger-fire-sales-attribution-48 | PASA | eligió «sales-attribution» |
| trigger-nofire-sales-attribution-49 | PASA | eligió «social-sales-flow» (esperada: social-sales-flow) |
| trigger-fire-av-breakdown-50 | PASA | eligió «av-breakdown» |
| trigger-nofire-av-breakdown-51 | PASA | eligió «short-video-script» (esperada: short-video-script) |
| trigger-fire-audience-insights-52 | PASA | eligió «audience-insights» |
| trigger-nofire-audience-insights-53 | PASA | eligió «community-replies» (esperada: community-replies) |
| trigger-fire-competitor-radar-54 | PASA | eligió «competitor-radar» |
| trigger-nofire-competitor-radar-55 | ERROR | respuesta sin JSON válido |
| trigger-fire-learning-loop-56 | ERROR | respuesta sin JSON válido |
| trigger-nofire-learning-loop-57 | PASA | eligió «content-calendar» (esperada: content-calendar) |
| trigger-fire-business-intel-58 | PASA | eligió «business-intel» |
| trigger-nofire-business-intel-59 | ERROR | respuesta sin JSON válido |
