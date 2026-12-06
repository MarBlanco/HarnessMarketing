# Threads — reglas de plataforma

**Estado de verificación: PARCIAL (API de Threads de Meta), consultado 2026-12-06.** Verificar cada trimestre. Lo que dice «no figura», «no se pudo leer» o «pendiente» no se usa. Lectura por un agente lector, resumida; si una cifra decide algo, releé la página.

Fuentes leídas:
- TP: https://developers.facebook.com/docs/threads/posts
- TO: https://developers.facebook.com/docs/threads/overview
- No se pudo leer: https://developers.facebook.com/docs/threads/threads-api-limits (404)

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Largo máximo del texto | verificado | 500 caracteres; los emojis cuentan por sus bytes UTF-8 | TP, TO |
| Enlaces por publicación | verificado | Hasta 5 enlaces únicos (texto más `link_attachment`); con más, la creación falla | TP |
| Medios en una publicación simple | verificado | Texto, o una imagen, o un video | TP |
| Carrusel | verificado | De 2 a 20 elementos (imágenes, videos o mezcla); cuenta como una publicación para el límite | TP, TO |
| Imagen | verificado | JPEG o PNG; hasta 8 MB; proporción hasta 10:1; ancho mínimo 320 px; sRGB | TP |
| Video | verificado | MOV o MP4; hasta 5 minutos y 1 GB; 23 a 60 FPS; ancho hasta 1.920 px; proporción entre 0,01:1 y 10:1 (recomendado 9:16) | TP, TO |
| Programar publicaciones por la API | **no figura** | Solo se describe crear el contenedor y publicar; no hay parámetro de programación. La programación, si existe, es de la herramienta que se use | TO |
| Límite de publicación | verificado | 250 publicaciones por la API en 24 horas móviles (un carrusel cuenta como una); respuestas: 1.000 en 24 horas | TO, TP |
| Permisos para publicar | verificado | `threads_basic` y `threads_content_publish`. Sin acceso avanzado aprobado, solo se publica por cuentas de prueba de la app | TP |
| Etiqueta de contenido hecho con IA | verificado | Parámetro `is_made_with_ai` al crear el contenedor; en carrusel va en el contenedor padre. La página menciona un etiquetado automático sin detallarlo | TP |
| Reglas de automatización y de contenido comercial | **no figura** | Ninguna de las dos páginas las trae | TP, TO |
| Controles de respuesta (quién puede responder) | **no se pudo leer** | La página remite a otra sobre gestión de respuestas que no se leyó | TO |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`
