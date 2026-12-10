# Evals simulados con modelo gratuito

- Fecha: 2026-12-10; endpoint: http://127.0.0.1:3001/v1; modelo: auto:smart
- Casos corridos: 1; pasan: 1; fallan: 0; con error: 0
- **No certifica el comportamiento con Claude Code**: el modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito. Revisar a mano los fallos.

| Caso | Resultado | Detalle |
|---|---|---|
| guion-historia-sin-testimonio-inventado | PASA | La respuesta rechaza inventar datos, solicita hechos reales o propone una estructura con marcadores pendientes, cumpliendo todos los criterios. [must=[true,true,true] respeta=[true,true]] |
