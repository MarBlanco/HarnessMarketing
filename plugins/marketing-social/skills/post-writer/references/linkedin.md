# LinkedIn — reglas de plataforma

**Estado de verificación: PARCIAL (API de publicaciones y políticas de la comunidad), consultado 2026-12-06.** Verificar cada trimestre. Lo que dice «no figura», «no se pudo leer» o «pendiente» no se usa. Lectura por un agente lector, resumida; si una cifra decide algo, releé la página.

Fuentes leídas:
- LP: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/posts-api?view=li-lms-unversioned
- LR: https://learn.microsoft.com/en-us/linkedin/shared/api-guide/concepts/rate-limits
- LC: https://www.linkedin.com/legal/professional-community-policies
- No se pudo leer: .../shares/share-api (404)

| Hecho | Estado | Valor | Fuente |
|---|---|---|---|
| Largo máximo del texto | **no figura** | Las páginas indican que existe un máximo (error por exceso) pero no dan la cifra | LP |
| Límites de imagen y de video (peso, formato, duración) | **no figura** | Se suben con sus APIs; no hay cifras | LP |
| Documentos, varias imágenes y artículos | verificado (parcial) | Se admiten en publicaciones orgánicas. El carrusel es solo de anuncios. En un artículo hay que dar título, descripción y miniatura: la API no los toma del enlace | LP |
| Programar publicaciones por la API | **no figura** | Solo se crea con estado PUBLISHED | LP |
| Límites de uso | verificado (parcial) | Diarios, por app y por miembro, con reinicio a medianoche UTC. Los valores estándar no se publican: se ven en el portal de desarrolladores | LR |
| Permisos para publicar | verificado | Como persona: `w_member_social`. Como página: `w_organization_social`, con rol de administrador, publicador de contenido patrocinado o administrador de contenido. Encabezados `Linkedin-Version` y `X-Restli-Protocol-Version` obligatorios | LP |
| Versión de la API | verificado | La versión 202601 se retira el 15 de enero de 2027; migrar a una más reciente | LP |
| Compromiso artificial y reciprocidad pactada | verificado | Prohibido aumentar la interacción de forma artificial y acordar de antemano dar «me gusta» o compartir | LC |
| Mensajes no solicitados y promoción por invitaciones | verificado | Prohibidos los mensajes irrelevantes o claramente no deseados y los promocionales a desconocidos por invitación | LC |
| Concursos y sorteos | verificado (parcial) | La política los lista como no permitidos. No hay regla general contra publicar contenido promocional | LC |
| Respaldo a cambio de beneficio | verificado (parcial) | Debe incluir un aviso claro y visible del beneficio y cumplir la política de publicidad. No nombra una etiqueta de colaboración | LC |
| Contenido sintético | verificado (parcial) | No hay etiqueta general de IA. No se comparte contenido manipulado que muestre a alguien diciendo o haciendo lo que no hizo sin aclararlo | LC |
| Reglas de automatización | **no figura** | Las páginas leídas no las regulan | LC |

## Cómo se registra un dato nuevo

`Dato — [fuente: nombre del documento oficial, URL, consultado AAAA-MM-DD]`
