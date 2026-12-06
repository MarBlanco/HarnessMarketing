---
name: youtube-metadata
description: Preparar los metadatos de un video de YouTube a partir de su guion o resumen - título fiel al contenido, descripción, capítulos con marcas de tiempo reales, etiquetas, categoría, brief de miniatura y declaraciones de contenido patrocinado o alterado, según el contrato video-youtube. Usar cuando hay un video grabado o un guion y falta cómo publicarlo, o para ordenar canales con varios videos. No escribe el guion del video largo ni videos cortos (short-video-script) y no publica ni sube nada.
---

# YouTube metadata

El título, la miniatura y la descripción prometen algo: el video tiene que cumplirlo.

## Antes de empezar

1. `tenants/<cliente>/brand.json` y el contrato `contracts/video-youtube.yaml`.
2. El guion, la transcripción o un resumen fiel del video terminado. Sin eso no se escriben capítulos.
3. Reglas verificadas de la plataforma: [references/youtube.md](references/youtube.md). Si dicen «PENDIENTE», no uses límites de caracteres ni de etiquetas.
4. Si se usan palabras clave de búsqueda, que vengan de una investigación con fuente (`web-research`); no se inventan volúmenes de búsqueda.

## Proceso

1. **Promesa real.** Qué aprende o logra la persona al ver el video, sin exagerar.
2. **Título.** Específico y fiel; dos o tres alternativas, con la recomendada marcada. Sin engaño ni mayúsculas gritadas.
3. **Descripción.** Primeras líneas con el resumen y la acción; luego capítulos, enlaces verificados y créditos.
4. **Capítulos.** Marcas de tiempo tomadas del video terminado, nunca estimadas. Si no hay marcas, se pide la transcripción.
5. **Etiquetas y categoría.** Pocas y relevantes, según la referencia verificada.
6. **Miniatura.** Brief: qué se ve y qué texto corto lleva. No muestra nada que el video no contenga.
7. **Declaraciones.** Contenido patrocinado o con colaboración, material de terceros, contenido alterado o generado, audiencia (si es para menores). Cada una pasa por una persona.
8. Pasá la pieza a `content-review`.

## Salida

Metadatos según los apartados del contrato, con afirmaciones etiquetadas y el estado `borrador`.

## Reglas

- Título y miniatura que no coinciden con el video son un hallazgo bloqueante.
- Nada de cifras de resultados, reseñas ni testimonios sin fuente o `[dato del cliente]`.
- Música, imágenes y clips de terceros se declaran y revisan antes de aprobar.
- No sube, programa ni publica; termina en `borrador`.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:youtube-publishing-and-metadata`
- `marketing-social-craft:thumbnail-design`
- `marketing-social-craft:youtube-long-form`
