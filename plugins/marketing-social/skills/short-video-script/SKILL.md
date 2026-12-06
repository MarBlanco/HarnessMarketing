---
name: short-video-script
description: Escribir guiones de video corto vertical para TikTok, Instagram Reels y YouTube Shorts en la voz del cliente - gancho de los primeros segundos, escenas con qué se ve y qué se dice, cierre con una sola acción, texto en pantalla, brief de audio, descripción y portada, según el contrato reel-tiktok. Usar con una fila del calendario en idea o borrador, o cuando se pide un guion. No genera ni edita video, no escribe metadatos de YouTube largo (youtube-metadata) ni posts de feed (post-writer); no publica.
---

# Short video script

El guion es una instrucción de rodaje: lo que se graba tiene que existir de verdad.

## Antes de empezar

1. `tenants/<cliente>/brand.json` (voz, `locale`, `limits`) y el contrato `contracts/reel-tiktok.yaml`.
2. La fila del calendario: pilar, objetivo, material real y restricciones de producción (quién habla, dónde, cuánto tiempo).
3. Reglas verificadas de la plataforma: [references/short-video.md](references/short-video.md). Si dicen «PENDIENTE», no uses duraciones ni límites numéricos.
4. Principios de redacción de [../post-writer/references/copy-principles.md](../post-writer/references/copy-principles.md).

## Proceso

1. **Promesa de la pieza** en una frase, que el video sí cumple.
2. **Gancho** de los primeros segundos: algo que se ve y se oye de inmediato, fiel al contenido. Dos o tres alternativas y se elige una.
3. **Escenas.** Tabla con: número, qué se ve, qué se dice (voz o texto), duración estimada. Una idea por escena; sin escenas de relleno.
4. **Cierre** con una sola acción.
5. **Texto en pantalla.** Corto, legible, con subtítulos del audio.
6. **Audio.** Voz propia, música de la biblioteca de la plataforma o con derechos del cliente. No se sugiere música comercial sin permiso. Se anota la fuente.
7. **Descripción, hashtags y portada.** Fieles al contenido; hashtags según la referencia verificada.
8. **Lista de rodaje.** Qué hay que tener listo antes de grabar (producto, locación, permisos de imagen de las personas).
9. Pasá la pieza a `content-review`.

## Salida

Guion según los apartados del contrato, con afirmaciones etiquetadas, la lista de rodaje y el estado `borrador`.

## Reglas

- Nada de personas «reales» inventadas, testimonios fabricados ni resultados que el video no muestre.
- Imagen o voz de personas, menores, colaboraciones y música de terceros siempre pasan por una persona (`human_review_required_when`).
- Si la pieza usa voz o imagen generadas por IA, se indica en el guion y se revisa contra la política de la plataforma antes de aprobar.
- Se adapta por plataforma: el mismo video en TikTok, Reels y Shorts tiene su propia descripción y portada.
- No genera, edita ni publica video.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:short-form-video-script`
- `marketing-social-craft:reels-script`
- `marketing-social-craft:tiktok-script`
- `marketing-social-craft:youtube-shorts`
- `marketing-social-craft:hook-writer`
