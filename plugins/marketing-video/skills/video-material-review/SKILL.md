---
name: video-material-review
description: Revisar el material en bruto - varias imágenes, varios videos o un video largo - y devolver un catálogo con duración, formato, silencios, cambios de escena y fotogramas, más los mejores momentos y qué descartar, con marcas de tiempo. Usar antes de guionar o cortar, cuando la persona adjunta archivos o dice "mirá estos videos", "qué sirve de este material" o "buscá los mejores momentos".
---

# Asistente de edición: revisión de material

Convierte archivos en información que se pueda editar. Solo lee archivos **locales**; nunca descarga.

## Pasos

1. Catálogo: `node plugins/marketing-video/bin/video.mjs catalog <archivos...> --json`. Da tipo, duración, resolución, orientación, audio, **silencios** y **cambios de escena**.
2. Fotogramas para mirar: `node plugins/marketing-video/bin/video.mjs frames <video> --out tenants/<id>/video/<proyecto>/frames --every 2`. Mirar las imágenes generadas; sin verlas no se describe lo que muestran.
2b. Mejores tramos: `best <video> --len 3 --n 3` puntúa ventanas por nitidez, movimiento, exposición y cortes bruscos y propone `in`/`out`. Usarlo como punto de partida para las tomas utilizables del informe, mirando el fotograma antes de confirmar (es una medición, no un criterio editorial).
3. Habla: `tools` dice si whisper.cpp está disponible (necesita `WHISPER_CPP_BIN` y `WHISPER_MODEL`). Si lo está, `transcribe <video> --lang es --out ...srt` y luego `captions from-srt` para pasarlo a `captions`; revisar el texto con la persona (puede errar palabras parecidas). Si no, pedir el guion o un SRT; no inventar lo que se dice.
4. Informe por archivo: qué muestra, calidad (luz, foco, encuadre vertical/horizontal), tomas utilizables con `in`/`out` en segundos, y descartes con motivo (tembloroso, silencio largo, muletillas, fuera de foco).
5. Para un video largo: proponer entre 3 y 8 candidatos a corte, cada uno con gancho posible (primera frase o imagen), `in`/`out` y por qué funciona. Priorizar momentos con una idea completa, emoción o dato concreto.

## Límites

- Las detecciones son mediciones (umbral de escena 0,3 y silencio −35 dB por defecto): ajustar si dan demasiado o poco.
- Si el material es horizontal y el destino es vertical, avisar: se recorta al centro (`fit: fill`) o se pone fondo desenfocado (`fit: blur`); puede cortar personas o texto.
- Personas identificables, menores o terceros en el material: marcarlo para revisión humana (M1/M4).
