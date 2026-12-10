---
name: video-finishing
description: Terminar el video - generar subtítulos (SRT, VTT o ASS con palabra resaltada), elegir y sintetizar efectos de sonido, anotar la música con su licencia, equilibrar voz y música y normalizar el volumen, todo con herramientas gratuitas. Usar cuando la persona pide "subtitulá", "ponele sonidos", "agregá música", "que se escuche bien" o "acabado de audio".
---

# Acabado: subtítulos y sonido

Todo gratis y local; nada de servicios de pago ni descargas automáticas.

## Subtítulos

1. Texto de origen, en este orden de preferencia: SRT/transcripción real (`transcribe --lang es` con whisper.cpp si `tools` lo detecta; pasarlo a `captions` con `captions from-srt` y revisar ortografía) → guion escrito (`captions from-script --text "..." --start 0 --end <s>` reparte por palabras) → texto dictado por la persona. Nunca inventar lo que se dice.
1b. Estilos de texto: `style` en cada caption (`title` grande arriba, `price` precio en caja, `cta` llamado a la acción en caja clara); sin `style` es el subtítulo normal.
2. Pasarlo a `captions` del `timeline.json` (con `words` para la palabra resaltada).
3. Exportar: `captions export <timeline.json> --format srt|vtt|ass --out ...`. El render usa ASS quemado. Fuente: una libre de la persona (por ejemplo, de licencia OFL) con `--font "<nombre instalado>"`; si no está instalada, el reproductor cae a otra.
4. Reglas: máx. 2 líneas de ~42 caracteres, 1–7 s en pantalla, ≤ ~17–20 caracteres por segundo, dentro de la zona segura. El export avisa lo que se pasa. Revisar ortografía y nombres propios con la persona.
5. Accesibilidad: dejar también el SRT por separado; muchas plataformas aceptan subtítulos aparte (verificar en la referencia oficial antes de prometerlo).

## Sonido

- **Efectos:** `video.mjs sounds` lista los sintetizados (`whoosh`, `pop`, `click`, `hit`, `riser`, `boom`, `glitch`, `sparkle`); se declaran en `audio.sfx` con `at` (segundos). Son simples y sin licencia que cumplir. Para más calidad, la persona puede usar efectos de Freesound u otra biblioteca con licencia libre (anotarla).
- **Música de terceros (canción conocida, "bajala de internet"):** negarse a descargarla; explicar que hay que usar música propia o con licencia; ofrecer los efectos sintetizados gratuitos y buscar pistas con licencia libre leyendo cada licencia.
- **Música:** el harness no la genera. La persona aporta un archivo **con licencia**; se anota en `audio.music.license` y su fuente (el validador lo exige). `video.mjs sounds` lista dónde buscar; la licencia vigente de cada sitio **no está verificada aquí**: leerla pista por pista, y revisar atribución y uso comercial. En TikTok e Instagram las reglas para cuentas de empresa pueden limitar el uso de música: no asumir.
- **Mezcla:** voz primero; música 0,15–0,3 con *ducking* automático; `loudnorm` a −14 LUFS de referencia. Sin voz, subir la música a 0,5–0,7 y dejar `duck: false`.

## Entrega

Lista de lo agregado (subtítulos, efectos con tiempos, música con licencia) y lo que falta aprobar.

Después de publicar (lo hace una persona): anotar el video en el registro con `registry add` (gancho, tipo de gancho, variante de portada, fecha) y cargar las métricas reales con `registry metrics`; `registry report` compara por gancho o portada y avisa cuando hay pocos datos.

## Locución sin voz propia

`node bin/video.mjs voice --text "..." --out voz.wav` genera una locución sintética local con las voces de Windows y se agrega como `audio.voiceover { src, synthetic: true }` (ver `docs/VIDEO.md`). Con música: `duck: false` y volumen bajo. Escucharla y rotularla como voz sintética al publicar.
