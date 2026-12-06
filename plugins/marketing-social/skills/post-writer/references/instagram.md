# Instagram — reglas de plataforma

**Estado de verificación: PARCIAL, consultado 2026-12-05.** Verificar cada trimestre. Los valores de abajo son de la **API de publicación de Meta** (Instagram Platform). Los límites de la aplicación móvil pueden diferir y no se verificaron. Lo que dice «pendiente» no se usa.

Fuentes leídas:
- P1: https://developers.facebook.com/docs/instagram-platform/content-publishing/
- P2: https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/reference/ig-user/media/

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Descripción: largo máximo | verificado (solo P2) | 2.200 caracteres | P2 |
| Hashtags y menciones por descripción | verificado (solo P2) | 30 hashtags y 20 menciones (@) | P2 |
| Elementos de un carrusel | verificado | Hasta 20 imágenes, videos o mezcla (una búsqueda previa había resumido 10; la página leída dice 20) | P1, P2 |
| Descripción en elementos de un carrusel | verificado | No se admite en los elementos; va en el contenedor del carrusel | P2, P1 |
| Carrusel: proporción | verificado | Todas se recortan según la primera imagen; por defecto 1:1 | P1 |
| Imagen de feed (API) | verificado | Solo JPEG; hasta 8 MB; proporción entre 4:5 y 1,91:1; ancho mínimo 320 px y máximo 1.440 px; espacio de color sRGB | P2, P1 |
| Reels (API): video | verificado | MOV o MP4; códec HEVC o H264; 23–60 fps; proporción entre 0,01:1 y 10:1, recomendada 9:16; hasta 300 MB; duración de 3 segundos a 15 minutos; ancho máximo 1.920 px | P2 |
| Reels (API): portada | verificado | JPEG, hasta 8 MB, recomendada 9:16 | P2 |
| Video de feed (no Reels): especificaciones | **no figura en la página de publicación (2.ª lectura completa, 2026-12-05)** | — | — |
| Límite diario de publicaciones por API | **contradicción en la propia página** | P1 dice 100 en una sección y 50 en otra, sin aclarar cuál rige. Consultar el valor real con el endpoint `GET /<IG_ID>/content_publishing_limit` | P1 |
| Contenedores creados por día | verificado | 400 en 24 horas móviles | P2 |
| Vencimiento del contenedor | verificado | 24 horas | P2, P1 |
| Etiqueta de colaboración de pago | verificado (parcial) | Parámetros `is_paid_partnership` y `branded_content_sponsor_ids` (máximo 2); solo con «Instagram API with Facebook Login»; no admitido en publicaciones solo para «mejores amigos» ni en contenido remezclado | P1, P2 |
| Reglas de comunidad, promociones y concursos de Instagram | pendiente | — | — |
| Etiquetas y menciones fuera de la API | pendiente | — | — |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`

Mientras figure «pendiente» o «no encontrado», el redactor trabaja sin ese dato y `content-review` lo señala como «a verificar».
