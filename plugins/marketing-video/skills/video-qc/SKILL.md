---
name: video-qc
description: Controlar la calidad del video terminado antes de la aprobación - formato y duración contra el perfil de la plataforma, volumen, picos, negros, imagen congelada y silencios con ffmpeg, más revisión de afirmaciones, derechos de música e imágenes y gates M1-M4. Usar cuando la persona pide "revisá el video", "está listo para publicar", "control de calidad" o después de un render.
---

# Control de calidad de video

1. Mediciones: `node plugins/marketing-video/bin/video.mjs qc <video.mp4> --platform reels`. Devuelve formato, resolución, códec, duración, volumen integrado (LUFS), pico real, negros, congelados y silencios. Sale con error si hay un problema duro (sin video, supera el máximo verificado).
2. Mirar el video **entero** (o los fotogramas del comienzo, el medio y el final con `frames`) y comparar con el guion aprobado: orden, textos, subtítulos legibles y dentro de la zona segura.
3. Contenido (gates del harness):
   - M1 coherencia con marca y voz; M2 afirmaciones con fuente o dato del cliente; M3 sin urgencia ni testimonios inventados; M4 cumplimiento (lo revisa una persona calificada, no se auto-certifica).
   - Derechos: cada imagen, clip y pista de música con origen y licencia anotados.
   - Personas identificables, menores o terceros: consentimiento confirmado por el cliente.
   - Divulgación comercial y contenido generado o alterado: marcar cuando corresponda (TikTok pide etiquetar IA; ver `short-video-script`).
4. Informe: lo medido, lo visto, lo no comprobado (por ejemplo, el audio no se «escuchó»: se midió) y la lista de cambios. Máximo 3 rondas; si siguen los problemas, detenerse e informar.
4a. Antes del render: `material-check <timeline.json>` (los clips existen y sus tramos caben). Después: `legibility <video.mp4> --timeline <timeline.json>` para ver qué subtítulos quedan sobre fondo claro o cargado.
4b. Checklist final: `publish-check <video> --platform reels --timeline <timeline.json> --cover <portada.png> --out checklist.md` junta lo medido y deja explícito lo que confirma una persona; entregarlo a la persona con el informe. Si marca una falla, corregir antes de pedir aprobación.
5. La publicación la decide una persona: este harness no publica ni envía (hook `guard-publish`).
