# Facebook — reglas de plataforma

**Estado de verificación: PARCIAL, consultado 2026-12-05.** Verificar cada trimestre. Los valores técnicos son de la **API de Páginas de Meta**. Lo que dice «pendiente» o «no encontrado» no se usa.

Fuentes leídas:
- PO: https://developers.facebook.com/documentation/pages-api/posts
- FE: https://developers.facebook.com/docs/graph-api/reference/page/feed (se leyeron textualmente unos 40.000 de ~59.700 caracteres; el resto solo por resumen, no confiable)
- RL: https://developers.facebook.com/docs/graph-api/overview/rate-limiting/
- PC: https://www.facebook.com/policies_center/pages_groups_events (Políticas de Páginas, Grupos y Eventos; leída en español)

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Largo máximo de una publicación de página | **no figura** (2.ª consulta) | Ni PO ni FE indican límite para `message`; se exige `link` o `message` | PO, FE |
| Programar publicaciones por API: ventana permitida | **contradicción confirmada en 2.ª lectura** | PO (inglés): entre 10 minutos y 30 días desde la solicitud. FE (español, tramo leído textual): entre 10 minutos y 75 días. Hasta que Meta lo aclare, usar el valor más estricto (30 días) | PO, FE |
| Permiso para crear publicaciones | verificado | `pages_manage_posts` (con token de página), más `pages_read_engagement` y `pages_show_list` según el caso | FE, PO |
| Límites de uso con token de página o de usuario del sistema | verificado | Se aplica el límite BUC: llamadas en 24 horas = 4.800 × usuarios activos | RL |
| Límites de plataforma (token de app o de usuario) | verificado | Llamadas por hora = 200 × usuarios; el límite por usuario no se divulga | RL |
| Promociones y concursos (política) | verificado | Deben cumplir las leyes aplicables: dar las reglas oficiales a los participantes, informar condiciones y requisitos y registrar la promoción ante las autoridades que correspondan. Los participantes deben liberar a Meta de responsabilidad y confirmar que Meta no la patrocina ni administra. No se puede pedir ni incentivar compartir, republicar, anunciar o etiquetar a otros para participar | PC (punto 7) |
| Juegos de azar, sorteos y loterías | verificado | Una página no puede promoverlos sin permiso previo por escrito de Meta | PC (punto 4) |
| Contenido de marca | verificado (parcial) | Si se recibió algo de valor por promocionar productos o servicios de terceros, hay que cumplir las Políticas de Contenido de Marca para divulgar su carácter comercial; la página es responsable de incluir las indicaciones necesarias | PC (puntos 10 y 12) |
| Políticas de contenido de marca: etiqueta y herramienta | **no se pudo leer** (2 intentos; la dirección de transparency.meta.com da 404 y el centro de ayuda solo devolvió el título) | — | — |
| Reglas de grupos: publicar como página o como persona | **no encontrado** | — | — |
| Formatos y proporciones de imagen y video en el feed | pendiente | — | — |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`

El texto de las políticas se leyó en español; si se cita, se cita esta lectura y no una traducción propia.
