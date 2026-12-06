# Fase C — Proveedores de datos: lo que dice la documentación oficial

Consulta hecha el **2026-12-06** leyendo las páginas oficiales indicadas. Todo dato de plataforma es «verificar cada trimestre». Lo que una página no dice figura como **no figura**. Lo que se leyó solo por un resumen automático de la página (no textual) está marcado **(resumen)** y debe confirmarse en la página completa antes de apoyar una decisión.

## Resumen para decidir

| Plataforma | Fuente oficial | Qué da | Uso para un negocio que automatice | Entra al MVP |
|---|---|---|---|---|
| YouTube | Data API v3 | Búsqueda y métricas públicas de videos y canales | Sí, con clave gratuita y cuota diaria | **Sí, automático** |
| Instagram | Graph API (hashtag search y business discovery) | Contenido público de cuentas Business o Creator, con límites fuertes | Solo con revisión de la app, acceso avanzado y verificación del negocio | No. Adaptador futuro |
| TikTok | Research API | Búsqueda de videos con métricas | Solo investigadores independientes o académicos sin fines de lucro | No disponible para uso comercial |
| TikTok | Display API | Videos del usuario que autoriza la app | Solo cuentas propias, sin búsqueda ni tendencias | No sirve para descubrir virales |
| Instagram y TikTok | Ingreso manual o CSV | Lo que una persona ve en el panel o en la app | Sin acceso especial | **Sí, manual** |

Proveedores externos (de pago o con scraping): **no evaluados en esta pasada**. Quedan fuera del MVP por dos criterios del autor: no pagar y no depender de scraping. Cuando se evalúe uno, se registra aquí con sus términos leídos antes de escribir cualquier adaptador.

## YouTube Data API v3

Fuentes leídas: `developers.google.com/youtube/v3/determine_quota_cost`, `.../docs/search/list`, `.../docs/videos`, `.../docs/channels`, `.../terms/developer-policies` (parcial, resumen) y `.../terms/api-services-terms-of-service` (completa). Ninguna muestra fecha de actualización.

- **Cuota por defecto:** 100 llamadas a `search.list` por día y 10.000 unidades diarias combinadas para el resto de los métodos. Se reinicia a medianoche del Pacífico. `videos.list`, `channels.list`, `commentThreads.list` y `playlistItems.list` cuestan 1 unidad. Toda solicitud cuesta al menos 1, incluso las inválidas, y cada página extra vuelve a costar.
- **Búsqueda (`search.list`):** parámetros `q`, `type`, `order` (`date`, `rating`, `viewCount`, `relevance`, `title`, `videoCount`), `relevanceLanguage`, `regionCode`, `videoDuration` (`any`, `short`, `medium`, `long`; los rangos no se definen en la página), `publishedAfter` y `publishedBefore`, `maxResults`, `pageToken`. **No figura** el máximo de resultados por página.
- **Métricas de un video (`videos`):** `viewCount`, `likeCount`, `commentCount`, `duration` (ISO 8601). `dislikeCount` solo lo ve el dueño del video. `favoriteCount` siempre vale 0. La página no dice que el dueño pueda ocultar `likeCount` ni `commentCount`; no se asume que siempre estén presentes.
- **Métricas de un canal (`channels`):** `subscriberCount` (redondeado a tres cifras significativas, y solo para el dueño si `hiddenSubscriberCount` es verdadero), `viewCount`, `videoCount` (solo públicos). `commentCount` del canal no se completa.
- **Almacenamiento (resumen, a confirmar):** los datos de la API de usuarios no autorizados se pueden conservar como máximo 30 días calendario, y la copia local debe mantenerse coherente con los datos vigentes. Esto limita el seguimiento histórico: el catálogo no puede guardar métricas de YouTube por más de 30 días sin refrescarlas.
- **Métricas derivadas (resumen, a confirmar):** la política indica que un cliente no puede reemplazar datos de la API por datos calculados por su cuenta ni usarlos para crear métricas derivadas, con una mención al 1 de junio de 2026 en su sección L. **Esto puede afectar a la puntuación de viralidad.** Hasta confirmarlo en la página completa, la puntuación se guarda como análisis propio separado, nunca reemplaza un dato de la API y se recalcula al presentar.
- **Uso comercial (resumen, a confirmar):** se prohíbe vender o redistribuir el acceso a la API y vender anuncios sobre contenido de YouTube sin aprobación. Un uso interno de análisis para planificar contenido no figura como prohibido en lo leído, pero **la última palabra es de quien opere el servicio**.
- **Scraping (resumen):** prohibido salvo lo que permitan `robots.txt` o un permiso escrito. Descargar o guardar el contenido audiovisual también requiere aprobación previa.
- **Conflicto sin resolver:** el resumen de la página de políticas menciona dos plazos distintos para borrar datos tras revocar la autorización (7 y 30 días). No se pudo resolver desde la página; se toma el más corto (7 días).

## Instagram (Graph API de Meta)

Fuentes leídas: `developers.facebook.com/docs/instagram-platform/` (resumen y `overview`), `.../hashtag-search`, `.../reference/ig-user/business_discovery`, `.../reference/ig-hashtag/recent-media` y los términos de la plataforma (versión en español, leída solo la parte textual). **No se leyeron:** la página de límites de velocidad de la Graph API, Insights, Content Publishing ni las Políticas para desarrolladores.

- **Búsqueda por hashtag:** solo hashtags, sin búsqueda por palabra clave. Devuelve contenido público de las últimas 24 horas en `recent_media`, con `caption`, `comments_count`, `like_count` (omitido si el dueño lo oculta), `media_type`, `permalink`, `timestamp`. **No devuelve el nombre de usuario ni las reproducciones.** Máximo 30 hashtags únicos por cuenta en una ventana móvil de 7 días. Máximo 50 resultados por página. Exige una cuenta Business o Creator, revisión de la app y la función «Instagram Public Content Access». A partir del 16 de febrero de 2027 cambia `top_media`, con un límite de 200 resultados por consulta.
- **Business discovery:** devuelve datos de otra cuenta Business o Creator (`followers_count`, `media_count`) y, al expandir `media`, `comments_count`, `like_count` y `view_count`. Exige permisos `instagram_basic`, `instagram_manage_insights` y `pages_read_engagement`. No devuelve cuentas con restricción de edad. Algunos Reels omiten `media_url`.
- **Acceso:** el acceso avanzado, necesario para servir cuentas que uno no administra, «requiere revisión de la app y verificación del negocio».
- **Límites:** «Business Discovery» y «Hashtag Search» están sujetos a límites de plataforma; el valor numérico **no figura** en las páginas leídas.
- **Términos (parte textual):** prohíben vender, licenciar o comprar datos de la plataforma, procesarlos para construir perfiles de usuarios sin consentimiento, descifrarlos o aplicarles ingeniería inversa, y usarlos para fines que la documentación no permita. Exigen borrar o actualizar datos cuando Meta o el usuario lo pidan y cuando ya no hagan falta. **No figura** una prohibición expresa de scraping en la parte leída; las Políticas para desarrolladores no se leyeron.

## TikTok

Fuentes leídas: `developers.tiktok.com/doc/about-research-api`, `.../research-api-specs-query-videos`, `.../display-api-overview`, `.../content-posting-api-get-started` y las condiciones para desarrolladores (última modificación indicada: 26 de diciembre de 2025). **No se leyeron** la API de Contenido Comercial ni las condiciones de las Research Tools.

- **Research API:** «independent and academic researchers who conduct research on a non-for-profit basis» (textual). Requiere solicitud y aprobación. La consulta de videos devuelve `view_count`, `like_count`, `comment_count`, `share_count`, `region_code` (país de registro del creador) y `hashtag_names`, entre otros. Filtros por fecha, usuario, región, hashtag, palabra clave y largo. Cada consulta exige `start_date` y `end_date` con un máximo de 30 días entre ambas y devuelve hasta 100 videos. **No figuran** los límites diarios ni las restricciones por región de acceso. Para un servicio comercial **no es una vía disponible** según la elegibilidad textual.
- **Display API:** muestra los videos y el perfil de un usuario que autorizó la app. No lista endpoints de búsqueda ni de tendencias.
- **Content Posting API:** solo publica. Los clientes sin auditoría publican en modo privado.
- **Descubrimiento comercial de virales:** **no se encontró** ninguna API oficial para esto en las páginas leídas.
- **Condiciones para desarrolladores:** prohíben el uso comercial o con fines no autorizados sin consentimiento escrito de TikTok (III.3c), el uso de robots o arañas para recolectar información (III.3k), superar el volumen razonable de solicitudes (III.3g), armar perfiles o bases de datos sobre personas (III.3h) y usar la información para competir con servicios de TikTok (III.3p). Los datos se pueden usar «solely for the purpose of developing, maintaining, and supporting your Applications». **No figura** un plazo de retención.

## Lo que esto implica para el diseño

1. Solo YouTube tiene una vía oficial, gratuita y de descubrimiento abierto que sirve a un negocio. El MVP se apoya en ella.
2. Instagram queda como adaptador futuro que depende de que quien opere la cuenta tenga la revisión de Meta y el acceso avanzado. Aun así, el hashtag solo ve 24 horas y no da vistas.
3. TikTok no tiene una vía oficial de descubrimiento para uso comercial. Se alimenta a mano.
4. El almacenamiento tiene que soportar **retención por fuente**: 30 días como máximo para los datos de YouTube, con refresco o borrado.
5. La puntuación es análisis propio, separado de los datos de la plataforma, hasta confirmar la política de métricas derivadas.
6. Un permiso para guardar datos de terceros no es un permiso para guardar sus videos: el sistema guarda identificadores, enlaces y análisis, no archivos.

Esto no es asesoramiento legal. Antes de ofrecer el servicio a terceros, una persona calificada debe leer las políticas completas.
