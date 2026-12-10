---
name: photo-to-video
description: Cuando el material son solo imágenes (sin clips de video), convertir varias imágenes en un video profesional para redes - orden narrativo, duración por foto, movimiento (zoom), transiciones, texto, música y subtítulos - sin generar imágenes con IA. Usar cuando la persona adjunta fotos y pide "un video con estas fotos", "slideshow profesional", "reel de producto con imágenes" o "historia con fotos".
---

# Fotos a video

1. Revisar las imágenes (`catalog` y mirarlas): calidad, orientación, texto dentro de la imagen y personas. Descartar las borrosas o repetidas y decir por qué.
2. Historia: orden con principio-medio-fin (gancho visual → detalle/beneficio → prueba → llamado a la acción), no cronológico por defecto. Pedir o escribir con `video-scriptwriter` el texto de cada foto.
3. Ritmo: 1,5–3 s por foto, más tiempo si lleva texto; alternar `zoom: in` y `out`; con música, ajustar a su pulso. Una foto de cierre con la marca o el llamado a la acción, 2 s.
4. Verticales de la plataforma: fotos horizontales con `fit` — en imágenes se recortan al centro; si importa el encuadre, la persona recorta antes. Avisar de las que pierden contenido.
5. Transiciones suaves (`fade`/`dissolve` 0,3–0,5 s) o corte seco al ritmo; evitar una transición distinta por foto.
6. Construir `timeline.json` con `video-editor`, subtítulos/sonido con `video-finishing`, control con `video-qc`. Todas las puertas de `video-producer` aplican.
7. Honestidad: una foto con movimiento sigue siendo una foto; no se simula video ni se presenta como grabación. No se inventan imágenes.

## Plantillas de arranque

Para no armar el timeline a mano hay tres plantillas (el resto del proceso de arriba aplica igual: orden narrativo, permisos, control de calidad):

- `node ${CLAUDE_PLUGIN_ROOT}/bin/video.mjs timeline template promo --images a.jpg,b.jpg,c.jpg --texts "uno|dos|tres" --cta "Escribinos" --brand <id> --out timeline.json`: promo de varias escenas (2,6 s por foto, transición suave, llamado a la acción al final).
- `... template reel --images ...` (3 a 12 fotos): resumen de lo mejor, cortes de 1,3 s.
- `... template motion --images una.jpg`: una foto con movimiento lento de zoom, 6 s.

`--brand` aplica el bloque `video` del perfil (subtítulos, gradación, transición). La plantilla no pone música: sumala con su licencia o dejala en silencio. Después: `timeline sfx-auto`, `material-check`, `render`, `qc`.
