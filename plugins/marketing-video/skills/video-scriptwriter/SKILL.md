---
name: video-scriptwriter
description: Escribir el guion de un video corto para redes a partir del material revisado y el brief - gancho de los primeros 3 segundos, desarrollo por escenas con lo que se ve y lo que se dice, texto en pantalla, llamado a la acción y duración por escena. Usar cuando la persona pide "el guion del reel", "escribime qué decir", "estructura del video" o cuando hay que ordenar clips sueltos en una historia.
---

# Guionista de video

Convierte material y objetivo en una estructura que se pueda editar. Tipos de gancho y estructuras por objetivo (vender, mostrar un proceso, llevar al local, responder una duda, historia corta, escena) y el formato del guion por tramo (visual, audio y texto en pantalla con tiempos) en [references/hooks-and-structures.md](references/hooks-and-structures.md). Se apoya en las skills de oficio ya incorporadas: `short-video-script` (plataforma y límites verificados), `reels-script`, `tiktok-script`, `story-writer`, `talking-head-and-piece-to-camera` y `scripting-and-storyboarding`. No las reemplaza: decide cuál usar según plataforma y formato.

## Estructura

| Parte | Regla de trabajo |
|---|---|
| Gancho (0–3 s) | una promesa o pregunta concreta, ya con imagen y texto; nunca empezar con logo ni presentación |
| Desarrollo | una idea por escena; cada escena dice qué se ve, qué se escucha y qué texto aparece |
| Giro o prueba | dato, demostración o antes/después **con fuente** o del cliente |
| Cierre | un solo llamado a la acción, coherente con el objetivo; con los datos de contacto reales (dirección, WhatsApp, usuario) que dé el cliente, o marcados como pendientes |

Tabla de escenas: N.º · Se ve (archivo, `in`–`out`) · Se dice / texto en pantalla · Duración · Sonido (efecto o música).

## Reglas

- Voz y tono salen de `brand.json` (`locale`: voseo o neutro). Sin muletillas de relleno.
- Texto en pantalla: máx. 2 líneas, legible en 1–2 s; cada afirmación numérica lleva `[fuente: ...]`, `[dato del cliente]` o `[hipótesis]`.
- Urgencia o escasez solo si son reales y confirmadas por el cliente. Sin testimonios inventados.
- Duración: la del brief; no superar el máximo verificado de la plataforma (`profiles.mjs`).
- Ritmo: en tomas de producto, planos de 1.5–3 s y un golpe (corte con destello o punch-in) cada 3–4 planos; el texto en pantalla cabe en 3 palabras o en una frase corta.
- Antes de entregar: comprobar que cada plano del guion existe en los crudos (archivo e `in`–`out`) o marcarlo «por grabar».
- Entregar guion + 2 variantes de gancho de distinto tipo para elegir (se pueden probar con `timeline hook`). Marcar lo que requiere revisión humana (precios, salud, personas, menores).
