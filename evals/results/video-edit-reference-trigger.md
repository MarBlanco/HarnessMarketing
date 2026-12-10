# Evals simulados con modelo gratuito

- Fecha: 2026-12-10; endpoint: http://127.0.0.1:3001/v1; modelo: auto:smart
- Casos corridos: 4; pasan: 4; fallan: 0; con error: 0
- **No certifica el comportamiento con Claude Code**: el modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito. Revisar a mano los fallos.

| Caso | Resultado | Detalle |
|---|---|---|
| trigger-fire-edit-reference-75 | PASA | eligió «edit-reference» |
| trigger-fire-edit-reference-76 | PASA | eligió «edit-reference» |
| trigger-nofire-edit-reference-77 | PASA | eligió «photo-to-video» (esperada: video-editor) |
| trigger-nofire-edit-reference-78 | PASA | eligió «video-qc» (esperada: video-qc) |
