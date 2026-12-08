# Producción de video (marketing-video)

Todo gratis y local. Necesitás **ffmpeg** (incluye ffprobe), de código abierto. Opcional: **whisper.cpp** (MIT) si querés transcribir; sin él se trabaja con el guion o un SRT.

## Flujo

1. Poné tus archivos en `tenants/<cliente>/video/<proyecto>/` (carpeta ignorada por git).
2. Pedí en lenguaje natural: «armame un reel con estas fotos y este video, con subtítulos y música». Se activa `video-producer`, que reparte el trabajo y frena en tres puertas: guion y plan, render de revisión, publicación.
3. El editor deja `timeline.json`. Vos aprobás el plan y corrés el comando de render que se imprime (o autorizás `--run`).
4. `qc` mide el resultado y una persona lo revisa antes de publicar.

## Comandos útiles

```powershell
node plugins/marketing-video/bin/video.mjs catalog clip1.mp4 foto1.jpg --json
node plugins/marketing-video/bin/video.mjs timeline new --project demo --platform reels --out timeline.json
node plugins/marketing-video/bin/video.mjs timeline validate timeline.json
node plugins/marketing-video/bin/video.mjs render timeline.json --out final.mp4
node plugins/marketing-video/bin/video.mjs qc final.mp4 --platform reels
node plugins/marketing-video/bin/video.mjs sounds
```

## timeline.json (contrato para tu app)

Versión 1. Campos: `project`, `platform`, `width`, `height`, `fps`, `clips[]` (`id`, `type` video|image, `src`, `in`/`out` o `duration`, `speed`, `fx` {`zoom` none|in|out, `punch`, `grade` none|warm|cool|contrast|mono|cine, `sharpen`, `vignette`, `grain`, `flash` (destello blanco al entrar), `fit` fill|blur}, `transition` {`type`, `dur`} con el clip anterior), `captions[]` (`start`, `end`, `text`, `words[]` opcional), `audio` {`music` {`src`, `volume`, `duck`, `license`}, `sfx[]` {`at`, `kind`}, `ambience` (fondo suave sin música, por defecto activo), `loudness`}. Tiempos en segundos; rutas locales relativas a la carpeta del archivo. Una app puede leerlo directamente o usar `render` como motor de referencia.

## Render liviano por etapas

Por defecto `render --run` procesa **un clip por vez** a intermedios en `.seg/` (con hash: si no cambió, se reutiliza) y luego une con transiciones, subtítulos y sonido. Así nunca hay muchas tomas abiertas a la vez y no se agota la memoria. Corre con prioridad baja y 2 hilos. `--single` usa un solo ffmpeg; `--width`, `--fps`, `--crf`, `--threads` ajustan calidad y carga. El audio sale limitado a −2 dBTP (el pico real tras comprimir en AAC) y los subtítulos respetan una zona segura distinta por plataforma (estimación editorial, verificar cada trimestre).

## Qué incluye y qué no

- Incluye: cortes, unión, transiciones, zoom en fotos, recorte de énfasis, gradación (incluida `cine`), viñeta, grano, destellos, subtítulos animados con palabra resaltada, efectos de sonido sintetizados, música con bajada automática bajo la voz, volumen normalizado, control de calidad.
- No incluye: generación de imagen, video, voz ni música con IA; gráficos animados; rastreo de caras. Los efectos sintéticos son simples.
- Música: aportá la tuya con licencia (el validador exige anotarla). `video.mjs sounds` lista dónde buscar; la licencia vigente de cada sitio no está verificada: leela pista por pista.
- Duraciones máximas: solo TikTok y Shorts verificados (`lib/profiles.mjs`); el resto figura «no verificado».
