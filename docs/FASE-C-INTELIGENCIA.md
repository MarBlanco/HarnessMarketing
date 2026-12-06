# Fase C — Inteligencia de marketing

Especificación. Estado: etapas 0 a 6 implementadas en `plugins/marketing-intel` salvo lo marcado «sistema externo». Proveedores y límites: [INTEL-PROVEEDORES.md](INTEL-PROVEEDORES.md). Decisión: ADR-009 en [DECISIONS.md](DECISIONS.md).

## Objetivo

Buscar videos que rindieron de forma excepcional en un nicho, entender por qué y convertirlos en oportunidades de contenido original para cada marca. Todo dato lleva su fuente, su fecha y si es real o estimado. Lo que infiere la IA se rotula como inferencia.

## Reglas que no cambian

1. Una afirmación, una fuente. Sin dato no hay conclusión.
2. Lo verificable y lo inferido por IA viven en campos distintos y nunca se mezclan.
3. Nada se publica ni se envía sin aprobación humana. Una oportunidad es una propuesta.
4. No se descargan ni se guardan videos ajenos: se guardan identificador, enlace, métricas y análisis propio.
5. Cada marca es independiente. El catálogo público por nicho es compartido; el análisis, las oportunidades y las adaptaciones son de cada cliente.
6. El harness define contratos, esquemas, skills y un adaptador de referencia. La ingesta continua, la base de datos y el seguimiento automático los corre un sistema externo de quien use el harness (ADR-002).

## Arquitectura independiente del proveedor

```
 Fuentes ──► Adaptadores ──► Catálogo ──► Motor de viralidad ──► Análisis (IA) ──► Oportunidades
 (YouTube,    (misma forma    (video-item     (viral-score)         (analysis)       (opportunity)
  manual,      de entrada y    + snapshots)                                          + gate M8
  otras)       de salida)
                                  ▲                                                       │
              Trend Radar ◄───────┘             Biblioteca por cliente ◄──────────────────┘
```

Un **adaptador** declara qué puede hacer (`capabilities`: buscar, obtener por identificador, línea base de un canal, comentarios, transcripción), cuántas llamadas le quedan y cuánto tiempo puede guardarse lo que devuelve (`retentionDays`). Devuelve siempre `video-item`. El resto del sistema no sabe de dónde vino un dato. Cambiar de fuente es agregar un adaptador; nada más se reconstruye.

## Módulos

| Módulo | Qué hace | Skill nueva | Se apoya en | Dónde corre |
|---|---|---|---|---|
| B1 Viral Content Finder | Busca por nicho, subnicho, palabras clave, país, idioma, plataforma, fecha y formato; filtra y ordena | `viral-finder` | `content-research-and-sourcing`, `market-researcher` | Adaptadores + skill |
| B2 Motor de viralidad | Rendimiento relativo, ranking, puntuación, datos faltantes | `virality-score` | `validate-data`, `statistical-analysis` | `lib/score.mjs` |
| B3 Análisis audiovisual | Gancho, guion, estructura, edición, duración, CTA, subtítulos, comentarios; por qué podría funcionar; adaptaciones | `video-analysis` | `viral-reverse-engineering`, `hook-writer`, `baoyu-youtube-transcript` | Skill (IA) |
| B4 Biblioteca | Videos, enlace, fuente, métricas, análisis, etiquetas, estado, historial | `content-library` | `memory-policy` | `lib/library.mjs` + motor |
| B5 Competitor Intelligence | Identifica competidores, analiza publicaciones y patrones, detecta oportunidades | `competitor-radar` | `competitor-analysis`, `competitive-intelligence` | Skill |
| B6 Trend Radar | Tendencias emergentes por nicho y plataforma; verificadas o preliminares | `trend-radar` | `trend-jacking` | `lib/trends.mjs` + skill |
| B7 Content Opportunity Generator | Ideas, guiones y campañas adaptadas a cada cliente | `opportunity-generator` | `content-pipeline`, `post-writer`, `short-video-script` | Skill |

Agentes: `intel-researcher` (solo lectura: consulta, puntúa y resume; no escribe) y `originality-reviewer` (revisor independiente del gate M8).

## Fuentes de datos

- **MVP automático:** YouTube Data API v3 con clave gratuita del operador. Tope de llamadas controlado por el adaptador (cuota diaria leída en la documentación).
- **MVP manual:** Instagram y TikTok por archivo CSV o JSON con las métricas que una persona ve y anota. Cada dato queda como `real` de origen manual y con su fecha.
- **Futuro, sin código todavía:** Instagram Graph API (business discovery y búsqueda por hashtag) cuando quien opere la cuenta tenga la revisión de Meta y el acceso avanzado. TikTok no tiene vía oficial de descubrimiento para uso comercial.
- **Fuera del MVP:** proveedores de scraping o de pago.

## Modelo de datos

Esquemas JSON en `plugins/marketing-intel/schemas/`.

| Esquema | Contenido |
|---|---|
| `video-item` | Plataforma, identificador, enlace, canal, fecha, formato, métricas (cada una con `value`, `kind` real / estimado / no_disponible y nota), fuente y fecha de extracción, caducidad |
| `viral-score` | Puntuación 0 a 100 o nula, confianza, componentes con peso, datos faltantes, línea base, etiqueta |
| `analysis` | Observaciones con evidencia (verificables) separadas de hipótesis (`inferencia_ia`), límites del análisis |
| `opportunity` | Basada en qué videos, idea, adaptación, riesgo de similitud, estado M8, estado |
| `trend-signal` | Término o tema, nicho, región, evidencia, estado verificada o preliminar, razón |
| `intel-profile` | Nicho, subnichos, palabras clave, regiones, idiomas, plataformas y competidores de un cliente |

## Almacenamiento

- **Catálogo compartido** (datos públicos por nicho): `.marketing/intel/catalog/` en archivos JSONL (`items.jsonl`, `snapshots.jsonl`). No se versiona.
- **Por cliente:** `tenants/<id>/intel/` con `profile.json`, `analyses/`, `opportunities/`, `library.json` (etiquetas y estado) y `trends.jsonl`. Protegido por `tenant-isolation`. No se versiona.
- **Retención por fuente:** cada registro lleva `retention.expiresAt`. Para YouTube es como máximo 30 días desde la extracción (resumen de la política, a confirmar). Pasado ese plazo, el dato se refresca o se borra con `purge`. Lo que persiste es el identificador y el análisis propio.
- **Historial:** `snapshots.jsonl` agrega una fila por consulta. Está sujeto a la misma retención; el seguimiento más largo requiere conservar solo análisis propios, no métricas de la plataforma.
- **Sistema externo:** puede cargar los mismos archivos en su base. El esquema es el contrato.

## Motor de viralidad (versión de fórmula `v1`, hipótesis a calibrar)

Entradas reales: vistas, fecha de publicación, `likeCount`, `commentCount`, suscriptores del canal si son públicos, vistas de los últimos N videos del mismo canal.

Componentes, cada uno en 0 a 100:

| Componente | Cálculo | Peso |
|---|---|---|
| Frente al canal | `vistas / mediana de vistas de los últimos videos del canal`, en escala log: razón 1 vale 0 y razón 10 o más vale 100 | 50 |
| Velocidad | `vistas / días desde la publicación` frente a la mediana del canal en la misma escala | 20 |
| Interacción | `(likes + comentarios) / vistas`, normalizada contra el valor mediano de la muestra | 20 |
| Frente a la audiencia | `vistas / suscriptores`, solo si el canal muestra suscriptores; el dato viene redondeado | 10 |

- Si falta un componente, su peso se reparte entre los presentes, la **confianza** baja en proporción y se lista en `missing`. Nunca se rellena con una estimación sin rotular.
- Etiquetas: `excepcional` (puntuación 70 o más y confianza 0,6 o más), `alto`, `normal`, `bajo`, `indeterminado`. Los umbrales son hipótesis y se calibran con datos reales.
- Una línea base con menos de 5 videos del canal baja la confianza y se declara.
- Los datos manuales no traen línea base: la puntuación queda `indeterminado` o con confianza baja.

## Análisis audiovisual con IA

Sin descargar el video. Fuentes: transcripción (cuando exista), título, descripción, duración, comentarios y datos de formato. Lo que requiere ver el video (edición, cortes, texto en pantalla) se marca «requiere revisión visual de una persona» a menos que se aporten capturas o notas. Cada observación cita su evidencia; cada hipótesis se rotula `inferencia_ia` con nivel de confianza. Las adaptaciones no copian: cambian ángulo, ejemplos y estructura según el perfil del cliente, y pasan por el gate M8.

## Gate M8 — originalidad y derechos

Aplica a toda pieza que nazca de un contenido ajeno. Revisa que no se copie texto, guion, estructura reconocible ni material protegido, que se declare la inspiración, que no se imite a una persona real ni se atribuya algo a su marca, y que el riesgo de similitud no sea alto. Lo hace un revisor que no escribió la pieza. No reemplaza a una persona calificada.

## Trend Radar

Una señal es **preliminar** hasta que cumple: al menos 5 videos de al menos 3 canales distintos en una ventana de 14 días y crecimiento observado en 2 o más extracciones. Entonces pasa a **verificada**. Los umbrales son hipótesis. Cada señal guarda su evidencia y su razón.

## Etapas y criterios de aceptación

| Etapa | Entrega | Criterio de aceptación |
|---|---|---|
| 0 | Esta especificación, tabla de proveedores y ADR-009 | Todo dato de plataforma con fuente leída y fecha; lo no leído marcado |
| 1 | Esquemas JSON y validador mínimo | Ejemplos válidos pasan, ejemplos inválidos fallan; un dato sin `kind` se rechaza |
| 2 | Adaptadores YouTube y manual, interfaz común | Tests con respuestas grabadas, sin red; cambiar de adaptador no cambia el catálogo; la clave nunca se imprime ni se guarda |
| 3 | Motor de viralidad | Datos faltantes bajan la confianza y quedan listados; un estimado nunca se presenta como real; resultado reproducible |
| 4 | Plugin `marketing-intel`: 7 skills, 2 agentes, gate M8 | `check-skills`, `check-consistency` y `plugin validate --strict` pasan; el router sugiere cada skill |
| 5 | Biblioteca, retención y aislamiento por cliente | `purge` borra lo vencido; un cliente no escribe en el de otro; ningún archivo de datos queda en git |
| 6 | Evals y verificación completa | Casos de disparo y honestidad definidos; tests, gitleaks y validación en verde; evals informados como no ejecutados contra un modelo |

## Qué no se hace en esta fase

Scraping, descarga de videos, proveedores pagos, publicación, gasto, conexión real a YouTube (la clave la carga quien opera el harness, nunca se guarda en el repositorio), Instagram y TikTok automáticos, seguimiento histórico continuo, análisis visual automático del video. Las pruebas usan los perfiles ficticios de `tenants/examples/`.

## Riesgos abiertos

1. La política de YouTube sobre métricas derivadas y retención se leyó solo en resumen. Confirmarla en la página completa antes de operar el servicio.
2. La forma exacta de las respuestas de la API de YouTube que usan los adaptadores es la documentada para los campos leídos; confirmarla contra una respuesta real al conectar la clave.
3. La cuota de búsqueda gratuita es baja (100 búsquedas diarias por defecto): el MVP descubre por nicho, no vigila de forma continua.
4. Los umbrales de puntuación y de tendencia son hipótesis sin calibrar.
5. Sin proveedor de pago, Instagram y TikTok dependen de carga manual.
