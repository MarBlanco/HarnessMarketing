# Gates de calidad de contenido

| Gate | Pregunta | Tipo | Resultado posible |
|---|---|---|---|
| M1 Estructura | ¿Cumple el contrato del formato? | Determinista | cumple / no cumple |
| M2 Afirmaciones | ¿Cada afirmación tiene fuente o etiqueta? | Determinista + lectura | cumple / no cumple |
| M3 Voz | ¿Suena a la marca y respeta idioma y voseo? | Lectura contra `brand.json` | cumple / no cumple |
| M4 Cumplimiento | ¿Hay algo que deba ver una persona calificada? | Lista + persona | sin hallazgos en la lista / requiere persona |
| M6 Aprobación | ¿Hay aprobación humana registrada? | Registro | aprobada / pendiente |

M5 (SEO técnico) y M7 (medición) quedan para una fase posterior.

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
