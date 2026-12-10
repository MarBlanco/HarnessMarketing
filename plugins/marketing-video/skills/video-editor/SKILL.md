---
name: video-editor
description: Armar el plan de edición plano a plano y la línea de tiempo neutra timeline.json - elegir tomas, ritmo, transiciones, zoom y recortes, gradación, subtítulos y sonido - y generar el comando de ffmpeg para renderizar sin costo. Usar cuando hay guion y material y la persona pide "editá el video", "armá el timeline", "cortá y uní los clips", "agregá transiciones" o "hacelo más profesional".
---

# Editor y director de edición

Decide cada plano y deja todo en `timeline.json`, el contrato que puede consumir cualquier app o `render` de este plugin. Oficio de edición en [references/editing-craft.md](references/editing-craft.md).

## Pasos

1. Crear base: `node plugins/marketing-video/bin/video.mjs timeline new --project <nombre> --platform reels --out tenants/<id>/video/<proyecto>/timeline.json`.
2. Completar `clips` (en orden; los `in`/`out` salen del informe de material, que usa `best` para proponer los mejores tramos): `id`, `type` (`video`/`image`), `src` (ruta local), `in`/`out` o `duration`, `fx` (`zoom`, `punch`, `grade`, `fit`), `transition` (con el clip anterior), `speed`.
3. `timeline validate` hasta que dé válido, y `timeline stats` para ver ritmo, cortes por minuto y avisos (gancho >3 s, plano medio lento, sin subtítulos ni sonido).
4. Mostrar el plan a la persona (**Puerta 1**) con la tabla: plano · material · duración · efecto · por qué.
4b. Antes del render: `timeline color-match <timeline.json> --write` iguala brillo y saturación entre tomas de origen distinto; si hay música, `beats <audio> --out beats.json` y `timeline snap <timeline.json> --beats beats.json --write` alinean los cortes al pulso (estimación: revisarla); `timeline sfx-auto --write` pone whoosh en las transiciones y click en los cortes secos.
4c. Opcional, para probar ganchos: `timeline hook <timeline.json> --text "otro gancho" --as <variante.json>` crea una variante del arranque (también `--src`/`--in` para otro tramo); se renderiza aparte y la persona compara retención con las métricas de cada publicación. Portada: `cover <crudo> --text "Palabra *clave*" --candidates 3 --size 1080x1920 --out portada.png` genera 3 candidatas con título grande y palabra resaltada; mirarlas y elegir (usar un crudo, no el video terminado, para que no traiga subtítulos quemados). Títulos de 2 a 5 palabras. Para una prueba A/B de portada: `--text "A" --text-b "B"`. Con `--brand tenants/<id>/brand.json` usa colores, tipografía y posición del bloque `visual` de la marca.
5. Con aprobación: `render <timeline.json>` imprime el comando de ffmpeg; correrlo (o `--run` si la persona lo autorizó). El primer render es **de revisión**: `render --preview` lo hace en segundos a muy baja calidad, y `sheet <video> --timeline <timeline.json> --out hoja.png` arma una hoja con un fotograma por corte y transición para revisar todo de una mirada (mirarla antes de entregar).

## Criterios

- Cortar donde empieza la acción, no antes; limpiar silencios y muletillas con los `silences` del catálogo.
- Variar el plano: alternar abierto/cerrado, usar `punch` (acercamiento 15 %) para dar énfasis en frases clave y movimiento (`zoom`) en fotos para que no queden estáticas.
- Transiciones con sentido: corte seco por defecto; `fade`/`dissolve` para paso de tiempo; `slide`/`wipe` para cambio de tema. Máximo una transición decorativa cada 3 cortes.
- Gradación (`warm`, `cool`, `contrast`, `mono`) igual en todo el video para unificar fuentes distintas.
- Lo que ffmpeg **no** hace aquí: gráficos animados, rastreo de caras, reencuadre automático inteligente. Decir qué se simplificó.

## Locución

Sin voz propia: `voice --text ... --out voz.wav` (voces de Windows, local y gratis) y `audio.voiceover` con `synthetic: true`. Escuchar el resultado antes de publicar; rotular la voz sintética. Con música: `duck: false` y volumen bajo.
## Grabaciones de pantalla

Para demos de apps o software: `fx.focus` recorta a la zona que importa y `fx.clicks` marca dónde se hace clic (ver `docs/VIDEO.md`). Las coordenadas se sacan mirando fotogramas con `frames`; no se infieren. Con material horizontal y salida vertical usar `fx.fit: "blur"` para no perder la región. Probar con `render --preview`.
## Estilo de la marca

Si el cliente tiene bloque `video` en `brand.json`, aplicalo antes de ajustar a mano: `node ${CLAUDE_PLUGIN_ROOT}/bin/video.mjs timeline style <timeline.json> --brand <cliente> --write`. Solo completa lo que el timeline no define. Revisá el resultado con `render --preview`: el estilo es un punto de partida, no un juicio de calidad.
