# Producción de video (marketing-video)

Todo gratis y local. Necesitás **ffmpeg** (incluye ffprobe), de código abierto. Opcional: **whisper.cpp** (MIT) si querés transcribir; sin él se trabaja con el guion o un SRT.

## Flujo

1. Poné tus archivos en `tenants/<cliente>/video/<proyecto>/` (carpeta ignorada por git).
2. Pedí en lenguaje natural: «armame un reel con estas fotos y este video, con subtítulos y música». Se activa `video-producer`, que reparte el trabajo y frena en tres puertas: guion y plan, render de revisión, publicación.
3. El editor deja `timeline.json`. Vos aprobás el plan y corrés el comando de render que se imprime (o autorizás `--run`).
4. `qc` mide el resultado y una persona lo revisa antes de publicar.

## Comandos útiles

- **Láminas con la marca:** `card --text "Una *idea* por lámina" --out lamina.png` y `carousel --texts "uno|dos|tres" --outdir carpeta [--brand brand.json] [--format feed|square|story] [--footer "@marca"] [--bg foto.jpg]`. PNG de 1080x1350 (feed), 1080x1080 o 1080x1920, con colores y tipografía del bloque `visual` del perfil, palabra clave resaltada con *asteriscos*, contador «n/total» y un `carrusel.json` con el texto de cada lámina. Avisa si el contraste entre texto y fondo es menor a 4,5:1. Solo renderiza texto ya aprobado; no lo redacta.

- **Plantillas desde fotos:** `timeline template <promo|reel|motion> --images a.jpg,b.jpg --out timeline.json [--texts "uno|dos"] [--cta "texto"] [--brand <id>]`. `promo` (2 a 8 fotos): 2,6 s por foto, transición suave y llamado a la acción al final. `reel` (3 a 12): cortes de 1,3 s con un deslizamiento cada tres fotos. `motion` (1 foto): zoom lento de 6 s. Arman un timeline válido; la música (con su licencia), `timeline style` y `timeline sfx-auto` se suman después. Son fotos: no se presentan como grabación.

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

## Efectos y transiciones

- **Transiciones** (`transition.type`): todas las de ffmpeg `xfade` (más de 50: `fade`, `dissolve`, `pixelize`, `hblur`, `diagtl`, `hlslice`, `radial`, `zoomin`, `circleopen`, `coverleft`, `revealup`...) y tres propias: `whipleft`, `whipright`, `whipup` (deslizamiento rápido con desenfoque de movimiento).
- **Por clip**: `ramp` {`from`,`to`} (rampa de velocidad dentro de la toma; sin audio original), `hold` (congela el último cuadro hasta 5 s), `fx.reverse`, `fx.stabilize` (deshake), `fx.handheld` (cámara en mano simulada), `fx.glitch`, `fx.leak` (luz que se cuela, `true` o 0–1), `fx.lut` (archivo .cube gratuito), `fx.grade` `teal`, `cine` y `studio` (luz de estudio: sombras levantadas, contraste limpio y blancos neutros, sin viñeta), `fx.clarity` (contraste local) y `fx.pulse` (parpadeo corto de luz; `true` cerca del final del clip o el segundo exacto del clip).
- **Locución local** (solo Windows): `voice --text "..." --out voz.wav [--voice "Microsoft Sabina Desktop"] [--rate -10..10]` genera una voz sintética con las voces que ya trae el sistema (SAPI); no descarga nada, no usa red. `voice --list` muestra las voces instaladas. Se suma al timeline como `audio.voiceover { src, at, volume, synthetic: true }`. Es voz sintética: rotularla donde la plataforma lo pida (el checklist de publicación lo recuerda). Con música: `voice --ranges voz.wav` mide los tramos con voz; copiarlos a `audio.voiceover.speech` y la música baja a un quinto solo mientras habla (sin sidechain). Sin `speech`, poner `audio.music.duck: false` y volumen bajo (0,1–0,15). En otros sistemas, generar la locución con otra herramienta y pasarla como `audio.voiceover.src`. Las voces de Windows suenan robóticas: sirven para guía y borradores, no para reemplazar una voz humana.
- **Grabaciones de pantalla** (solo videos): `fx.focus` `{ x, y, w, h }` recorta a una región del cuadro de origen (fracciones de 0 a 1, ancho y alto de al menos 0,1) antes de ajustar al formato; con `fx.fit: "blur"` la región queda completa sobre un fondo desenfocado. `fx.clicks` `[{ at, x, y }]` (hasta 20) dibuja un marco amarillo de 0,6 s en ese punto del cuadro de salida. Las coordenadas las pone la persona mirando el video: no hay seguimiento automático del cursor y el resaltado es un cuadrado, no un círculo.
- **Voz de mejor calidad (Kokoro, opcional):** `voice --engine kokoro --text "..." --out voz.wav [--voice ef_dora|em_alex|em_santa] [--speed 0.5..1.5]`. Kokoro-82M (pesos Apache-2.0) corre en CPU, sin red, con voces en español neutro o mexicano; no clona voces ni tiene acento argentino. Instalación local, fuera del repositorio (carpeta `.tts/`, ignorada por git; con `MARKETING_TTS_DIR` se cambia):

  ```powershell
  py -3.10 -m venv .tts/venv
  .tts/venv/Scripts/python.exe -m pip install kokoro-onnx soundfile numpy
  mkdir .tts/modelos
  gh release download model-files-v1.0 --repo thewh1teagle/kokoro-onnx --pattern kokoro-v1.0.onnx --dir .tts/modelos
  gh release download model-files-v1.0 --repo thewh1teagle/kokoro-onnx --pattern voices-v1.0.bin --dir .tts/modelos
  ```

  Descarga unos 350 MB (modelo 310 MiB y voces 26 MiB) más unos 200 MB de paquetes. Sin esta instalación, `voice` sigue usando las voces de Windows. Sigue siendo voz sintética: rotularla al publicar.
- **Audio**: `audio.denoise` (quita ruido de fondo del audio original).
- `node plugins/marketing-video/bin/video.mjs tools` muestra qué filtros y herramientas opcionales hay en tu equipo.

## Calidad de edición

- `timeline color-match`: mide brillo y saturación de cada toma y las acerca a la mediana (`fx.match`). Incluye un balance de blancos leve (`match.r`, `match.bl`, tope ±0.06).
- `beats <audio>` + `timeline snap`: estima BPM y pulso, y ajusta hasta ±0,3 s la duración de cada clip para que el corte caiga en un beat; los subtítulos y efectos acompañan. Es una estimación (energía y autocorrelación): funciona con música de pulso marcado, mal con ambiente. No toca clips con `ramp` o `hold`.
- `timeline sfx-auto`: whoosh antes de cada transición y click en cada corte seco.
- `render --preview`: 360 px, 15 fps, calidad mínima, para decidir antes del render real.
- `sheet`: hoja de contacto con un fotograma por corte y transición.
- `best <crudo> --len 3 --n 3`: puntúa tramos del crudo por nitidez, movimiento moderado, exposición y ausencia de cortes bruscos, y propone los mejores sin solaparse. Es una ayuda para elegir: mirá el tramo antes de usarlo.
- `timeline hook <timeline> --text "otro gancho" [--src <video> --in <s>] --as <variante.json>`: variante A/B del arranque (otro texto de apertura y, si se pide, otro tramo en el primer clip) sin mover duraciones ni subtítulos. Se renderiza aparte; la comparación de retención la hace una persona con las métricas de cada publicación.
- `cover <video> --out portada.png --text "Velas *para regalar*" --candidates 3 --size 1080x1920`: portadas candidatas. Elige fotogramas con sujeto grande en el centro, color vivo y buena exposición, y los guarda como `portada-1.png`, `-2`, `-3` para que elijas. El título va grande, con la palabra clave resaltada entre `*asteriscos*`, sobre una caja oscura para que se lea sobre cualquier imagen, y dentro de la franja central que la grilla de perfil sigue mostrando (se asume recorte 3:4 desde el centro; hipótesis a verificar cada trimestre). Con `--brand tenants/<id>/brand.json` toma el bloque opcional `visual` de la marca (`accentColor`, `textColor`, `boxColor`, `boxOpacity`, `font`, `titlePosition`: arriba, centro o abajo, todo en `#RRGGBB`); lo que falta usa el estilo por defecto, y la tipografía tiene que estar instalada en el equipo que renderiza. Avisa si el título es largo o no tiene palabra resaltada. Usá un crudo: en el video terminado el fotograma ya trae los subtítulos quemados. No mide qué portada rinde más: eso lo dice el rendimiento publicado (variante A/B).
- Subtítulos automáticos con whisper.cpp (`transcribe <video> --lang es --out subtitulos.srt`): el programa y el modelo no vienen incluidos; los instala la persona (gratis, MIT). Se encuentran con dos variables de entorno: `WHISPER_CPP_BIN` (ruta a `whisper-cli.exe`) y `WHISPER_MODEL` (ruta a un `ggml-*.bin`). Probado con el modelo `small` en español: transcribe bien, pero puede errar palabras parecidas (por ejemplo «tasas» por «tazas»), así que revisá el SRT antes de usarlo.
- Corrección de volumen: al terminar el render se mide el volumen real y, si queda a más de 1,5 LU del objetivo (pasa con audio escaso, como solo efectos y ambiente), se sube la ganancia y se limita el pico, regrabando solo el audio. Se desactiva con `--no-loudfix`. Con picos limitados el objetivo exacto no siempre se alcanza: vela-postre pasó de −18,9 a −15,4 LUFS.
- `publish-check <video> --platform reels --timeline <tl.json> --cover <portada.png> --out checklist.md`: checklist de publicación. Separa lo medido (formato, códec, duración, volumen, pico, negros, congelados, subtítulos, gancho a tiempo, música, portada) de lo que solo confirma una persona (marca, fuentes, urgencia, cumplimiento M4, consentimientos, derechos, divulgación, haberlo visto y oído, texto del post). Sale con error si hay una falla medida. No publica ni envía nada: termina en «pendiente de aprobación humana». Los límites de duración y de texto de Instagram no están verificados aquí y se marcan para revisar.
- `material-check <timeline.json>`: comprueba que cada clip existe, que su `in`–`out` cabe en el crudo y avisa de tramos repetidos. Es la parte medible de «el guion coincide con el material»; que cada plano diga lo que el guion pretende lo confirma una persona.
- `legibility <video.mp4> --timeline <timeline.json>`: mide el fondo detrás de cada subtítulo en el video renderizado y avisa si es muy claro o muy cargado de detalle. Es una estimación (el texto quemado entra en la medida): señala dónde mirar.
- `cover ... --text "A" --text-b "B"`: prueba A/B de portada, dos portadas del mismo video con distinto fotograma y título (`-A.png`, `-B.png`).
- `registry add|metrics|report`: registro local (`tenants/local/video/registry.json`, o `--file`) de qué gancho y portada llevó cada video publicado y cómo rindió. Los datos los carga una persona desde la plataforma; el harness no estima métricas. El informe agrupa por tipo de gancho o variante de portada (`--by cover`) y no concluye con menos de 5 publicaciones por grupo.
- `timeline style <timeline.json> --brand <id|brand.json> [--write]`: aplica el estilo de video de la marca (bloque `video` de `brand.json`: subtítulos con tipografía, tamaño y colores, gradación, zoom de fotos, transición y música). Solo rellena lo que el timeline no define; lo ya escrito manda y `--font` pisa la tipografía. Es la única forma de que cada cliente salga con su identidad sin repetirla pieza por pieza.
- Ducking: la música baja sola cuando hay voz (`audio.music.duck`, activo por defecto; `false` lo apaga).
- Transcripción local: `WHISPER_CPP_BIN` y `WHISPER_MODEL` apuntan al binario y al modelo de whisper.cpp; si no están definidas, `tools` dice qué falta.
- Zoom con suavizado (arranca y frena sin tirones) y estilos de texto `title`, `price`, `cta`.
- Los intermedios de `.seg/` se invalidan solos cuando cambia `RENDER_REV` en `lib/render.mjs`.

## Receta de edición de una referencia

La skill `edit-reference` descompone la edición de un video de referencia que ya tenés en un archivo (cortes, texto en pantalla, subtítulos, movimiento, sonido, gancho) en una hoja de ritmo y la traduce a parámetros del timeline y a un bloque `video` de `brand.json`. Mide con `catalog`, mira fotogramas, pide tu aprobación antes de aplicar nada y no copia guion ni planos. Nunca descarga videos.

## Herramientas opcionales externas (no se incluyen en el repo)

| Herramienta | Para qué | Licencia | Uso |
|---|---|---|---|
| auto-editor | quitar silencios y pausas | Unlicense (dominio público) | `pip install auto-editor`, luego `video.mjs autocut` |
| Remotion | títulos y cierres animados (React) | Remotion License: gratis para personas, organizaciones sin fines de lucro y empresas de hasta 3 empleados; el resto necesita licencia de empresa (leída el 2026-12-08; cambia en Remotion 5.0: verificar) | instalar en `plugins/marketing-video/remotion` (`npm install remotion @remotion/cli react react-dom typescript @types/react`), luego `video.mjs title` |
| whisper.cpp | transcripción local para subtítulos con voz real | MIT | ver `video.mjs transcribe` |

Remotion **no se vendoriza ni se redistribuye**: solo está nuestra plantilla (`plugins/marketing-video/remotion/`, código propio) y cada persona instala Remotion por su cuenta aceptando su licencia. Si lo usás en una empresa de más de 3 personas, comprá la licencia de empresa. Renderiza con un solo proceso y prioridad baja, pero usa un navegador interno: es más pesado que ffmpeg. `--width` en `title` admite 1080, 810, 540 o 270.

No se incorporaron RIFE (interpolación de cuadros), rembg (recorte de fondo) ni OpenCV (seguimiento de sujeto): necesitan modelos pesados que saturan una PC común, y el objetivo del render es no colgarla.

## Qué incluye y qué no

- Incluye: cortes, unión, transiciones, zoom en fotos, recorte de énfasis, gradación (incluida `cine`), viñeta, grano, destellos, subtítulos animados con palabra resaltada, efectos de sonido sintetizados, música con bajada automática bajo la voz, volumen normalizado, control de calidad.
- No incluye: generación de imagen, video, voz ni música con IA; gráficos animados; rastreo de caras. Los efectos sintéticos son simples.
- Música: aportá la tuya con licencia (el validador exige anotarla). `video.mjs sounds` lista dónde buscar; la licencia vigente de cada sitio no está verificada: leela pista por pista.
- Duraciones máximas: solo TikTok y Shorts verificados (`lib/profiles.mjs`); el resto figura «no verificado».
