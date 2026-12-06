# Video corto — reglas de plataforma (TikTok, Reels, Shorts)

**Estado de verificación: PARCIAL, consultado 2026-12-05.** TikTok y Reels (vía API) verificados en parte; **Shorts, descripción de Reels y reglas de música en Instagram y YouTube, pendientes.** Verificar cada trimestre. Lo que dice «pendiente» o «no encontrado» no se usa.

## TikTok (API de publicación de TikTok para desarrolladores)

Fuentes leídas, con fecha de última actualización que muestran las páginas:
- DP: https://developers.tiktok.com/doc/content-posting-api-reference-direct-post (25-nov-2026)
- MT: https://developers.tiktok.com/doc/content-posting-api-media-transfer-guide (26-nov-2026)
- QC: https://developers.tiktok.com/doc/content-posting-api-reference-query-creator-info (26-nov-2026)
- CS: https://developers.tiktok.com/doc/content-sharing-guidelines (30-nov-2026)
- MU: https://www.tiktok.com/legal/page/global/music-usage-confirmation/en
- BC: https://www.tiktok.com/legal/page/global/bc-policy/en

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Descripción (campo `title`) | verificado | Máximo 2.200 runas UTF-16; opcional | DP |
| Formatos de video | verificado | MP4 (recomendado), WebM, MOV; códecs H.264 (recomendado), H.265, VP8, VP9 | MT |
| Fotogramas por segundo | verificado | De 23 a 60 | MT |
| Tamaño de imagen | verificado | Alto y ancho entre 360 y 4.096 px | MT |
| Tamaño máximo de archivo | verificado | 4 GB | MT |
| Duración máxima | verificado | Todos los creadores pueden publicar videos de 3 minutos; algunos, de 5 o 10 minutos. Por API, hasta 10 minutos. El valor del creador se consulta con `max_video_post_duration_sec` y hay que respetarlo | MT, QC, CS |
| Divulgación de contenido comercial (API) | verificado | `brand_content_toggle` (colaboración paga con un tercero) y `brand_organic_toggle` (promoción del propio negocio). La tabla leída es ambigua sobre cuál es obligatoria | DP |
| Divulgación: reglas de la interfaz | verificado | La opción de divulgar viene apagada por defecto; al activarla se ofrece «Tu marca» y «Contenido de marca» y hay que marcar al menos una; las etiquetas son «Contenido promocional» y «Colaboración pagada»; el contenido de marca no puede ser privado | CS |
| Declaración antes de publicar | verificado | Confirmación de uso de música; si hay contenido de marca, se suma el enlace a su política. Privacidad sin valor por defecto; comentarios, dúo y pegado se activan manualmente | CS |
| Política de contenido de marca | verificado (parcial) | Vigente desde el 30-oct-2026: el contenido de marca debe activar la divulgación comercial y se etiqueta automáticamente; hay industrias prohibidas o restringidas | BC |
| Etiqueta de contenido generado por IA (API) | verificado | `is_aigc` (por defecto falso); si es verdadero agrega la etiqueta «Creator labeled as AI-generated» | DP |
| Contenido generado por IA (normas de la comunidad) | verificado (español e inglés; el inglés, solo el resumen) | Se exige etiquetado claro cuando se usan IA o edición para representar personas o escenas de forma realista; no se permite contenido de IA que engañe sobre asuntos de interés público o dañe a personas. Versión leída: publicada 25-ago-2026, vigente desde 24-sep-2026; el detalle de «más información» quedó en un tramo no leído | https://www.tiktok.com/community-guidelines/en |
| Música | verificado (parcial) | La persona confirma que no hay música protegida o que obtuvo las licencias necesarias; si no puede confirmarlo, no debe aceptar | MU |
| Biblioteca de música comercial y reglas para cuentas de empresa | **no se pudo leer (2 intentos)** | La página de ayuda respondió vacía. La página de confirmación de música (MU) no menciona cuentas de empresa. Existe un enlace a la biblioteca en https://ads.tiktok.com/business/creativecenter/music, sin leer | — |
| Música: licencias | verificado | Hay que confirmar que no hay música protegida o que se obtuvieron y pagaron las licencias de composición y de grabación; de lo contrario, no aceptar. Si se publica igual, puede retirarse | MU |
| Divulgación comercial (normas de la comunidad) | verificado (parcial) | «Quien promocione un producto, marca o negocio debe usar el ajuste de divulgación de contenido de TikTok». La página de ayuda del ajuste respondió vacía | https://www.tiktok.com/community-guidelines/en |
| Clientes de API sin auditar | verificado | Todas las publicaciones quedan privadas; hasta 5 usuarios por 24 horas; la cuenta debe ser privada al publicar | DP, CS |
| Tope diario de publicaciones por creador | verificado | Aproximadamente 15 por día y por cuenta, compartido entre todos los clientes de Direct Post | CS |
| Ayuda de TikTok sobre contenido de marca | **no se pudo leer** | La página redirigió y no mostró texto | — |

## Instagram Reels (API de Meta)

Las especificaciones de video y portada de Reels por API están en la referencia de Instagram (`../../post-writer/references/instagram.md`).

## YouTube Shorts

Verificado 2026-12-05 (páginas de ayuda de YouTube, ver `../../youtube-metadata/references/youtube.md`): duración máxima 3 minutos; proporción cuadrada o vertical (la cifra exacta no figura en esas páginas); resolución máxima 1080p. La música de Shorts y sus reglas no se leyeron: pendiente.

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`

## Estructura recomendada de una escena

| N.º | Se ve | Se dice / texto en pantalla | Duración estimada |
|---|---|---|---|
| 1 | … | … | … |

Las duraciones son estimadas por el guionista y se ajustan al editar; los topes verificados arriba son el límite duro.
