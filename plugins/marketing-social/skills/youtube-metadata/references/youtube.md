# YouTube — reglas de plataforma

**Estado de verificación: PARCIAL, consultado 2026-12-05.** Verificar cada trimestre. Lo que dice «pendiente» o «no encontrado» no se usa.

Fuentes leídas:
- CH: https://support.google.com/youtube/answer/9884579?hl=en (capítulos)
- ED: https://support.google.com/youtube/answer/57404?hl=en (editar la configuración del video)
- DS: https://support.google.com/youtube/answer/12948449?hl=en (descripciones)
- TH: https://support.google.com/youtube/answer/72431?hl=en (miniaturas)
- PP: https://support.google.com/youtube/answer/154235?hl=en (contenido de marca y etiquetas de divulgación)
- API: https://developers.google.com/youtube/v3/docs/videos (se leyó textualmente hasta unos 39.900 de ~58.500 caracteres)
- QU: https://developers.google.com/youtube/v3/determine_quota_cost (leída completa en la segunda consulta)
- BP: https://support.google.com/youtube/answer/17596007?hl=en (contenido de marca; leída completa)
- AL: https://support.google.com/youtube/answer/14328491?hl=en (contenido alterado o sintético; leída completa)
- SH: https://support.google.com/youtube/answer/10059070?hl=en (Shorts; leída completa)
- SU: https://support.google.com/youtube/answer/12779649?hl=en (subir Shorts; leída completa)

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Capítulos: cantidad mínima | verificado | Al menos 3 marcas de tiempo, en orden ascendente | CH |
| Capítulos: primera marca | verificado | Debe ser 00:00 | CH |
| Capítulos: duración mínima | verificado | 10 segundos | CH |
| Título: largo máximo | verificado | 100 caracteres; la API admite cualquier carácter UTF-8 válido salvo `<` y `>` | ED, API |
| Descripción: largo máximo | verificado | 5.000 caracteres; la API excluye `<` y `>` | ED, DS, API |
| Etiquetas | verificado | Ayuda: sin límite numérico y «papel mínimo» en el descubrimiento, salvo para términos que suelen escribirse mal. API: máximo 500 caracteres en total; se descartan etiquetas de más de 100 caracteres, de un solo carácter y duplicadas | ED, API |
| Miniatura de video | verificado | Recomendada 3840 × 2160 px; ancho mínimo 640 px; proporción 16:9; JPG o PNG; hasta 50 MB; requiere cuenta verificada y hay un límite diario de miniaturas personalizadas | TH |
| Miniatura de Shorts | verificado | Recomendada 2160 × 3840 px; alto mínimo 640 px; proporción 9:16 | TH |
| Divulgación de promoción paga | verificado | Si hay contenido de marca, patrocinios, respaldos u otras relaciones comerciales, hay que activar la opción de promoción paga en los detalles del video; agrega una etiqueta de divulgación al inicio | PP |
| Contenido alterado o sintético | verificado | Hay que declararlo si parece real; en la API, `containsSyntheticMedia` | ED, API |
| Contenido para niños | verificado | Hay que indicar si el video es «para niños» (cumplimiento de COPPA); en la API, `selfDeclaredMadeForKids` | ED, API |
| API: cuota diaria por defecto | verificado | 10.000 unidades diarias para el resto de los endpoints, más 100 llamadas de `search.list` y 100 de `videos.insert`; se reinicia a medianoche, hora del Pacífico | QU |
| API: costo de `videos.insert` | verificado (segunda lectura) | Cuota propia: 100 llamadas por día por defecto; cada llamada cuesta 1. Tabla y texto coinciden en el costo de 1 por llamada | QU |
| Contenido de marca: definición y divulgación | verificado | Contenido influido por un socio comercial a cambio de algo de valor; aplica a videos, descripciones, comentarios, directos y Shorts. Hay que declararlo con la opción de promoción paga en YouTube Studio; el creador es responsable de que la divulgación sea clara y visible. Si no se declara, YouTube puede aplicar la etiqueta y penalizar | BP |
| Contenido de marca: categorías | verificado | Prohibidas: drogas recreativas, armas y municiones, software de hackeo, productos falsificados, servicio de redacción de ensayos académicos. Restringidas: alcohol, servicios financieros, salud y medicamentos, apuestas, política y elecciones (el socio debe estar certificado por Google donde se exija). No se pueden incrustar anuncios de video en el contenido. Se excluye de YouTube Kids | BP |
| Contenido alterado o sintético: qué declarar | verificado | Declarar en YouTube Studio («Uso de IA») si es realista: hace que una persona real diga o haga algo que no hizo, altera imágenes de un hecho o lugar real, genera una escena realista que no ocurrió o crea música como foco principal. No hace falta declarar contenido no realista ni ediciones menores (filtros, subtítulos, mejora de resolución, clonar la propia voz para una locución, videojuegos) | AL |
| Contenido alterado: etiquetas y sanciones | verificado | Puede haber etiqueta en el reproductor o en la descripción ampliada; YouTube puede ponerla solo (herramientas de IA de YouTube, metadatos C2PA, detección). Declarar no limita por sí solo la audiencia ni la monetización. No declarar de forma reiterada puede llevar a etiqueta manual, retiro o suspensión del Programa de Socios | AL |
| Shorts: duración y forma | verificado | Hasta 3 minutos; proporción cuadrada o vertical; resolución máxima 1080p. La proporción numérica exacta no figura en esas páginas | SH, SU |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`
