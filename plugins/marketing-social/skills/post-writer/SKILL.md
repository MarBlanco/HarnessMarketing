---
name: post-writer
description: Redactar publicaciones de feed para Instagram (imagen o carrusel), Facebook (página o grupo), Threads, X, LinkedIn, Pinterest y Reddit en la voz del cliente - gancho, cuerpo con una sola idea, llamada a la acción única, brief visual y texto alternativo, según los contratos post-ig, post-fb, post-threads, post-x, post-linkedin, pin-pinterest y post-reddit. Usar cuando hay una fila del calendario en estado idea o borrador, o se pide un post concreto. No escribe guiones de video (short-video-script), metadatos de YouTube (youtube-metadata) ni mensajes de WhatsApp (whatsapp-messages); no publica ni programa.
---

# Post writer

Un post, una idea, una acción. Escrito para esa plataforma y esa marca, nunca copiado entre redes.

## Antes de empezar

1. `tenants/<cliente>/brand.json`: voz, `locale` (idioma y voseo), `limits`. Sin perfil validado, `brand-onboarding` primero.
2. El contrato de la plataforma: `contracts/post-ig.yaml`, `post-fb.yaml`, `post-threads.yaml`, `post-x.yaml`, `post-linkedin.yaml`, `pin-pinterest.yaml` o `post-reddit.yaml`.
3. La fila del calendario (pilar, objetivo, material). Sin material real no se escribe.
4. Las reglas verificadas de la plataforma en `references/`: [instagram](references/instagram.md), [facebook](references/facebook.md), [threads](references/threads.md), [x](references/x.md), [linkedin](references/linkedin.md), [pinterest](references/pinterest.md) o [reddit](references/reddit.md). Si dicen «PENDIENTE», «no figura» o «no se pudo leer», no uses ningún límite numérico ni asumas la regla. Reddit no se pudo leer: sus reglas se leen a mano el día de publicar.
5. Principios de redacción: [references/copy-principles.md](references/copy-principles.md).

## Proceso

1. **Idea central** en una frase y qué quiere que haga la persona después.
2. **Gancho.** La primera línea debe sostenerse sola, ser fiel al contenido y no prometer lo que el post no entrega.
3. **Cuerpo.** Una sola idea, desarrollada con detalles reales del producto o servicio (datos del cliente). Nada de relleno.
4. **Llamada a la acción** única y concreta, con destino que exista (enlace, mensaje, visita).
5. **Brief visual.** Qué se ve, encuadre, texto en pantalla y formato; qué activo del cliente se usa. Si falta el activo, se pide, no se inventa.
6. **Texto alternativo** descriptivo de la imagen.
7. **Variante.** Solo si se pide: una alternativa de gancho, no un post nuevo.
8. **Autorrevisión mínima** y luego pasá la pieza a `content-review`.

## Salida

Pieza según los apartados del contrato, con cada afirmación etiquetada (`[fuente: …]`, `[dato del cliente]` o `[hipótesis]`), y una línea final con el estado: `borrador`.

## Reglas

- Una pieza por plataforma; el mismo contenido en otra red se reescribe, no se pega.
- Precios, stock, plazos, promociones: solo con `[dato del cliente]`.
- Nada de testimonios, reseñas o cifras inventadas; nada de urgencia que no sea real.
- Hashtags, menciones y etiquetas solo según la referencia verificada y el criterio del cliente.
- No publica, programa ni envía. Termina en `borrador`.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:caption-writer`
- `marketing-social-craft:hook-writer`
- `marketing-social-craft:carousel-writer`
- `marketing-social-craft:hashtag-strategy`
- `marketing-social-craft:instagram-growth`
- `marketing-social-craft:facebook-strategy`
- Otras plataformas: `marketing-social-craft:threads-post`, `x-growth`, `linkedin-post-writer`, `pinterest-pin-design`, `reddit-marketing`
