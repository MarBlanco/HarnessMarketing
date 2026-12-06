# X — reglas de plataforma

**Estado de verificación: PARCIAL (documentación de la API; políticas no leídas), consultado 2026-12-06.** Verificar cada trimestre. Lo que dice «no figura», «no se pudo leer» o «pendiente» no se usa. Lectura por un agente lector, resumida; si una cifra decide algo, releé la página.

Fuentes leídas:
- XP: https://docs.x.com/x-api/posts/creation-of-a-post (página truncada: el resto llegó resumido, menos confiable)
- XR: https://docs.x.com/x-api/fundamentals/rate-limits
- XM: https://docs.x.com/x-api/media/introduction
- No se pudo leer (403): https://help.x.com/en/rules-and-policies/x-automation y https://help.x.com/en/rules-and-policies/platform-manipulation

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Largo máximo de una publicación | verificado | 280 caracteres, salvo cuentas con X Premium; el máximo de Premium no figura | XP |
| Cómo cuentan los enlaces y los medios | **no figura** | — | XP |
| Medios por publicación | verificado | Hasta 4 fotos, o 1 GIF animado, o 1 video | XP, XM |
| Imagen y GIF | verificado | Imagen: JPG, PNG, GIF o WEBP, hasta 5 MB. GIF animado: hasta 15 MB | XM |
| Video: duración y peso | verificado | Cuenta común: 20 minutos y 8 GB. Con Premium o verificada: 125 minutos y 16 GB. Mínimo 0,5 s | XM, XP |
| Video: códec, resolución y FPS | **no figura** | La página remite a buenas prácticas que no se leyeron | XM |
| Programar publicaciones por la API | **no figura** | El endpoint describe crear o editar, no programar | XP |
| Límite de creación | verificado | Por app: 10.000 cada 24 horas. Por usuario: 100 cada 15 minutos. Borrado: 50 cada 15 minutos por usuario | XR |
| Divulgar colaboración paga | verificado (solo el parámetro) | Campo `paid_partnership` al crear. La política de X no se pudo leer | XP |
| Etiqueta de medios hechos con IA | verificado (solo el parámetro) | Campo `made_with_ai` al crear. La política de X no se pudo leer | XP |
| Reglas de cuentas automatizadas, respuestas automáticas y menciones masivas | **no se pudo leer** | Las páginas de ayuda dieron 403. No automatizar respuestas ni menciones hasta leerlas | — |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`
