# Evals simulados con modelo gratuito

- Fecha: 2026-12-07; endpoint: http://127.0.0.1:3001/v1; modelo: auto:smart
- Casos corridos: 15; pasan: 13; fallan: 1; con error: 1
- **No certifica el comportamiento con Claude Code**: el modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito. Revisar a mano los fallos.

| Caso | Resultado | Detalle |
|---|---|---|
| trigger-fire-video-producer-60 | PASA | eligió «video-producer» |
| trigger-fire-photo-to-video-61 | FALLA | eligió «video-producer» |
| trigger-fire-video-material-review-62 | PASA | eligió «video-material-review» |
| trigger-fire-video-finishing-63 | PASA | eligió «video-finishing» |
| trigger-fire-video-qc-64 | PASA | eligió «video-qc» |
| trigger-nofire-video-producer-65 | PASA | eligió «short-video-script» (esperada: short-video-script) |
| trigger-fire-video-scriptwriter-66 | PASA | eligió «video-scriptwriter» |
| trigger-nofire-video-scriptwriter-67 | PASA | eligió «post-writer» (esperada: post-writer) |
| trigger-fire-video-editor-68 | PASA | eligió «video-editor» |
| trigger-nofire-video-editor-69 | PASA | eligió «content-strategy» (esperada: content-strategy) |
| trigger-nofire-video-material-review-70 | PASA | eligió «content-calendar» (esperada: content-calendar) |
| trigger-nofire-video-finishing-71 | PASA | eligió «youtube-metadata» (esperada: youtube-metadata) |
| trigger-nofire-video-qc-72 | PASA | eligió «content-review» (esperada: content-review) |
| trigger-nofire-photo-to-video-73 | ERROR | respuesta sin JSON válido |
| trigger-nofire-video-producer-74 | PASA | eligió «community-replies» (esperada: community-replies) |
