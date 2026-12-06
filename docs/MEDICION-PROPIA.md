# Medición de la cuenta propia: fuentes y límites

Fuentes leídas el 2026-12-06. Los datos de plataforma se marcan «verificar cada trimestre».

## Qué está verificado

**Instagram** (documentación oficial de la plataforma de Instagram, referencia de insights de un medio: developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights, versión v27.0; sin fecha de publicación visible)
- Métricas de reels: `views`, `reach`, `likes`, `comments`, `shares`, `saved`, `ig_reels_avg_watch_time`, `ig_reels_video_view_total_time`, `reels_skip_rate`, `reposts`, `total_interactions`.
- Métricas de publicaciones del feed: además `follows` y `profile_visits`. Historias: `link_clicks`, `navigation`, `replies`.
- «No hay insights para ningún medio dentro de un álbum»: los elementos hijos de un carrusel no se importan.
- Los datos pueden tardar hasta 48 horas y se guardan hasta 2 años. Una métrica sin datos devuelve un conjunto vacío, no `0`.
- `impressions`, `plays`, `video_views` y otras están deprecadas (changelog con fechas de 2024 y 2025). No se usan.
- `reach` figura como «estimada» y `views` como «en desarrollo». El puntaje las trata como datos del panel, con esa salvedad.

**TikTok** (Display API, developers.tiktok.com/docs/en/tiktok-api-v2-video-object)
- Campos: `id`, `create_time` (segundos Unix UTC), `duration` (segundos), `view_count`, `like_count`, `comment_count`, `share_count`, `share_url`.
- Requiere Login Kit, el alcance `video.list` y la aprobación de TikTok para la aplicación. Devuelve solo videos públicos de la cuenta que autoriza.
- No hay guardados, tiempo de reproducción, alcance, fuente de tráfico ni seguidores nuevos en esa API.
- La Research API es solo para investigadores acreditados; no sirve para las métricas privadas de una cuenta propia.

## Qué NO se pudo verificar

- Cómo exportar las métricas desde Meta Business Suite, la app de Instagram o TikTok Studio, el formato del archivo y los nombres de sus columnas. Las páginas de ayuda no devolvieron texto legible. Por eso **no existe un importador de esos archivos**: la persona usa la plantilla CSV propia o `--map` para renombrar sus encabezados.
- La unidad de `ig_reels_avg_watch_time`. Se exige `--watch-unit ms|s`; sin él queda «no disponible».
- La forma exacta del sobre de la respuesta de cada API. Los importadores aceptan una lista de elementos con los campos verificados.
- La definición oficial de «retención». Instagram solo publica `reels_skip_rate` (saltos en los primeros 3 segundos), que no equivale a la retención del puntaje: no se mapea.
- La Business API de TikTok no se consultó.

## Cómo se carga

| Fuente | Comando | Entrada |
|---|---|---|
| Plantilla CSV propia | `own-import <csv> --tenant <id>` | Valores copiados del panel |
| CSV con columnas del panel | `own-import <csv> --map "Visualizaciones=views,..."` | Solo renombra encabezados |
| Respuesta de la API de Instagram | `own-import-ig <json> --observed-at <fecha> [--watch-unit ms\|s]` | `[{ id, permalink, timestamp, media_product_type o format, followers?, insights }]` |
| Respuesta de la Display API de TikTok | `own-import-tiktok <json> --observed-at <fecha> [--followers N]` | Lista de videos con los campos verificados |

Los importadores no hacen llamadas de red ni piden credenciales: la persona obtiene la respuesta con su propio acceso y guarda el archivo.

## Comparar períodos

`own-compare --tenant <id> --a-from 2026-10-01 --a-to 2026-10-31 --b-from 2026-11-01 --b-to 2026-11-30` da la mediana de puntuación y de vistas de cada período. Con menos de 3 piezas puntuadas en alguno, no concluye. Una diferencia es una correlación, no una causa.
