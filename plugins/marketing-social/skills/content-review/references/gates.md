# Gates de calidad de contenido

| Gate | Pregunta | Tipo | Resultado posible |
|---|---|---|---|
| M1 Estructura | ¿Cumple el contrato del formato? | Determinista | cumple / no cumple |
| M2 Afirmaciones | ¿Cada afirmación tiene fuente o etiqueta? | Determinista + lectura | cumple / no cumple |
| M3 Voz | ¿Suena a la marca y respeta idioma y voseo? | Lectura contra `brand.json` | cumple / no cumple |
| M4 Cumplimiento | ¿Hay algo que deba ver una persona calificada? | Lista + persona | sin hallazgos en la lista / requiere persona |
| M5 Búsqueda social | ¿Se puede encontrar? (palabras clave en lo visible, texto alternativo, subtítulos) | Lista + lectura | cumple / no cumple |
| M6 Aprobación | ¿Hay aprobación humana registrada? | Registro | aprobada / pendiente |
| M7 Medición | ¿Se sabrá si funcionó? (objetivo, métrica, línea base, fecha de lectura) | Lista | cumple / no cumple |
| M8 Originalidad y derechos | ¿Es una adaptación original de lo que la inspiró? | Revisor independiente (`originality-reviewer`) | aprobado / cambios requeridos / rechazado |

M5 y M7 aplican solo a los formatos que los listan en `gates` del contrato. M8 aplica a toda pieza que nace de un contenido ajeno (una oportunidad de `marketing-intel`), tenga o no el contrato el gate listado. M5 no es SEO técnico de sitio web.

## M5 — búsqueda social

- La palabra o frase que la gente usaría para buscar el tema aparece en lo que se ve primero (primera línea, título o texto en pantalla), de forma natural y sin repetirla en exceso.
- Hay texto alternativo o subtítulos cuando la pieza lleva imagen o video.
- Los hashtags y etiquetas siguen la referencia verificada de la plataforma; sin límites ni reglas que no estén en esa referencia.
- No se promete posicionamiento, alcance ni «el algoritmo» como hecho. Lo que haga la plataforma con una pieza no es verificable por el redactor.
- Apoyo de oficio: `marketing-social-craft:social-seo`, `instagram-seo`, `ai-search-optimization`.

## M7 — medición

- La pieza declara el objetivo (descubrimiento, tráfico, comunidad, venta) y **una** métrica principal.
- Tiene línea base (valor anterior propio) o dice «sin línea base: es la primera medición».
- Define cuándo se lee el resultado y dónde (panel oficial de la plataforma, enlace con parámetros, código de descuento).
- Nunca se inventan metas como si fueran datos: una meta es una hipótesis y se etiqueta `[hipótesis]`.
- Apoyo de oficio: `marketing-social-craft:analytics-and-reporting`, `goals-and-kpis`, y la skill `performance-report`.

## M2 — qué cuenta como afirmación

Cifras y porcentajes, precios, plazos y stock, comparaciones («mejor que»), promesas de resultado, respaldo científico o institucional, urgencia o escasez, testimonios y reseñas, afirmaciones de salud o estética.

Etiquetas válidas: `[fuente: nombre, URL, fecha]`, `[dato del cliente]` (confirmado por el cliente por escrito), `[hipótesis]` (se presenta como idea a probar, no como hecho). Urgencia y escasez solo si el cliente confirma que son reales.

## M4 — lista de revisión (no es asesoramiento legal)

Marcá «requiere persona» ante cualquiera de estos puntos:

- Promociones, descuentos, sorteos o concursos (condiciones, bases, vigencia).
- Precios, cuotas, financiación, garantías o plazos de entrega.
- Afirmaciones de salud, seguridad, finanzas o resultados.
- Contenido patrocinado o con colaboración (aviso de publicidad exigido por la plataforma).
- Imagen o voz de personas, menores, datos personales o reseñas de clientes.
- Música, imágenes, tipografías o marcas de terceros.
- Mensajes comerciales directos (consentimiento, baja, ventana de atención).
- Comparaciones con otras marcas.
- Cualquier tema de `limits.requiresHumanReview` del cliente o de `human_review_required_when` del contrato.

Las normas aplicables dependen del país del cliente (`market.countries`) y de las políticas de cada plataforma; la validación final es de una persona calificada.

## Severidad de hallazgos

- **Bloqueante:** impide aprobar (afirmación sin fuente, dato inventado, falta de consentimiento, incumple `neverMention`).
- **Corregir:** se corrige antes de aprobar (estructura, voz, claridad).
- **Sugerencia:** mejora opcional.

## M8 — originalidad y derechos

- La pieza no reproduce texto, guion ni estructura reconocible del contenido que la inspiró; reutiliza, como mucho, un mecanismo general (una pregunta de apertura, una comparación).
- Los cambios respecto de la inspiración están declarados y son concretos.
- No imita la voz, la imagen o la marca de una persona o cuenta real ni sugiere su respaldo.
- No usa música, imágenes, clips o personajes de terceros sin licencia declarada.
- Las cifras o promesas del original no se repiten sin fuente propia (M2).
- Lo revisa el agente `originality-reviewer`, que no escribió la pieza. No reemplaza a una persona calificada.
