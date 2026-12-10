# Decisiones (ADR)

## ADR-001 — Licencias estrictas y procedencia

- **Contexto:** el harness es de código abierto y de uso general, y puede sostener servicios comerciales de terceros. Todo lo que contenga debe poder usarse y venderse.
- **Decisión:** solo se incorpora contenido con licencia MIT, Apache-2.0, BSD o ISC, con aviso conservado en `THIRD_PARTY.md` y commit fijado en `harness.lock.json`. Se excluyen ELv2, GPL/AGPL, CC-NC y repositorios sin licencia. Las skills se escriben de cero en español; de los repositorios existentes se toman patrones (estructura, ideas de control), no texto.
- **Consecuencias:** más trabajo de redacción, pero el resultado es 100 % propio y se puede vender. Los repositorios estudiados (social-media-skills, everything-claude-marketing, marketing-skill, kai-cmo-harness) son referencia de ideas. De kai-cmo-harness solo se podría tomar lo MIT, y se evita por su relicenciamiento reciente.
- **Pendiente:** elegir la licencia propia del harness. Hasta entonces, todos los derechos reservados.
- **Enmienda (ADR-006):** se permite incorporar texto textual MIT, Apache-2.0, BSD o ISC, sin modificarlo, con su LICENSE junto a los archivos, commit fijado y hash por archivo. Sigue prohibido ELv2, GPL/AGPL, CC-NC y repositorios sin licencia.

## ADR-002 — El harness no es un servicio en ejecución

- **Contexto:** un harness de Claude Code sirve para diseñar, probar y evaluar; un servicio en internet necesitaría su propio motor (API de modelos, cola de aprobación, conexión a redes), que queda fuera de este repositorio.
- **Decisión:** este repositorio produce contratos, esquemas, gates, evals y skills. el motor de cualquier servicio los consume; no se reescriben allí.
- **Consecuencias:** los esquemas (`tenants/_schema`, `contracts/`) se mantienen en formatos neutros (JSON y YAML) que cualquier motor pueda leer.

## ADR-003 — Datos por cliente

- **Decisión:** ninguna skill fija una marca. Cada cliente se describe en `tenants/<id>/brand.json` (marca, voz, público, mercado, idioma y voseo, canales, límites, reglas de cumplimiento). Los perfiles de `tenants/examples/` son ficticios y generales (rubros, países e idiomas distintos).
- **Consecuencias:** el mismo harness sirve a cualquier persona que contrate el servicio; el perfil activo lo carga el hook de inicio de sesión.

## ADR-004 — Aprobación humana preventiva

- **Decisión:** publicar, enviar mensajes y gastar requieren confirmación explícita, aplicada por un hook de PreToolUse (preventivo), no solo por instrucciones.
- **Límite conocido:** el hook cubre herramientas y comandos que reconoce; no sustituye los permisos de las cuentas conectadas. Las credenciales de redes nunca viven en el harness.

## ADR-005 — Datos de plataformas

- **Decisión:** límites, formatos y políticas de Instagram, Facebook, TikTok, YouTube y WhatsApp se toman solo de documentación oficial, con URL y fecha de consulta, y se marcan «verificar cada trimestre». Lo no confirmado se declara como no confirmado.
- **Primera verificación (2026-12-05):** parcial. Quedan registrados solo los datos leídos en la página oficial; las contradicciones entre páginas de Meta (límite diario de Instagram 50 o 100; ventana de programación de Facebook 30 o 75 días) se anotan sin elegir. Las páginas largas se leyeron textualmente solo en parte. Lo no leído figura como «pendiente», «no encontrado» o «no se pudo leer» en cada `references/`.
- **Segunda verificación (2026-12-05):** se completaron YouTube (contenido de marca, contenido alterado, Shorts, costo de `videos.insert` = 1), WhatsApp (componentes, rechazos, límites de envío) y TikTok (música y normas de IA, en parte). Siguen abiertos: contradicciones de Meta confirmadas (Instagram 50/100; Facebook 30/75 días, se usa el valor más estricto), video de feed de Instagram sin especificaciones en la página, políticas de contenido de marca de Meta y TikTok (páginas vacías o 404), reglas de promociones de Instagram, calidad del número de WhatsApp y política de WhatsApp en inglés.

## ADR-006 — Alcance exclusivo de redes sociales y sumar en vez de reescribir

- **Contexto:** el harness queda dedicado a vender, publicar y gestionar comunidad en redes sociales. Ya existen muchas skills y agentes con licencia permisiva, incluidos los oficiales de Anthropic.
- **Decisión:** se suma lo que sirve, sin modificarlo, en plugins aparte (`marketing-social-craft`, `marketing-sales`). Las skills propias de `marketing-social` quedan como capa de orquestación (perfil del cliente, contratos, gates, aprobación humana) y apuntan a las skills de oficio. Todo lo incorporado lleva LICENSE, commit fijado y hash por archivo en `third-party.manifest.json`, y lo verifica `scripts/check-consistency.mjs`.
- **No se incorpora:** archivos `.mcp.json` de terceros (instalarían conectores), SEO web general, CRM, reuniones ni pronóstico de ventas.
- **Datos de Meta:** quien opere una cuenta con acceso en vivo a Meta puede probar los valores reales; los huecos de documentación de Meta quedan «no verificado aquí».

## ADR-007 — Licencia propia, candidatos del catálogo y M4

- **Licencia del harness:** Apache-2.0 (licencia permisiva y habitual en proyectos abiertos), porque el repositorio será de código abierto y Apache-2.0 da concesión de patentes, exige conservar avisos y es compatible con todo lo incorporado (MIT y Apache-2.0). Archivos `LICENSE` y `NOTICE` en la raíz; el campo `license` de cada `plugin.json` refleja el contenido del plugin.
- **Candidatos evaluados (2026-12-05, leyendo LICENSE y README):**
  - Marketing Psychology (MIT, licencia del propio plugin): **incorporado** (5 skills de solo Markdown, sin código).
  - Humanize Kit (MIT): **no incorporado.** Trae instalador, scraper, perfil de voz global en el directorio del usuario y una función de registro de correo; choca con el perfil de voz por cliente. Se tomó la idea (puntuar señales por niveles y escalar cuánto reescribir) en una skill propia: `authenticity-review`.
  - Slop Stopper (MIT con Commons Clause): **no incorporable**, la cláusula restringe vender un servicio derivado. Se tomó la idea (revisor que no vio cómo se escribió y pide los datos que faltan) en `authenticity-review` y `content-pipeline`, sin copiar texto.
  - Posty (AGPL-3.0): **excluido** por licencia. Es además un conector a un servicio alojado con cuenta de pago.
  - Adspirer (MIT), vidIQ (Apache-2.0), Creative Claw (Apache-2.0): **no incorporados.** Son conectores a servicios alojados que requieren cuenta y envían datos a terceros; las skills solo funcionan con ese servicio. Gastar en anuncios queda fuera de alcance. Pueden usarse como conectores aparte, siempre bajo `guard-publish`.
- **M4:** sigue sin autocertificarse. Se agregó `content-review/references/compliance.md` (fuentes oficiales leídas: FTC y Ley 24.240 de Argentina; lo no leído, marcado) y `docs/COMPLIANCE.md` con lo que el harness hace y no hace y qué revisar antes de ofrecer un servicio a terceros. La revisión legal calificada por país queda como paso obligatorio de quien opere el servicio, no como algo que el harness pueda dar.
- **Flujo de contenido:** `content-pipeline` adapta el flujo de `harness-work` y `harness-review` (código) a piezas de contenido. Las skills de código se conservan sin modificar y no se usan para contenido.

## ADR-008 — Prioridad a lo oficial de Anthropic (2026-12-06)

- **Decisión del autor:** lo oficial de Anthropic (skills, agentes, comandos y conectores) tiene prioridad y se incorpora todo lo que sirva para vender y gestionar redes. Reemplaza las exclusiones de ADR-006 sobre CRM, reuniones, pronóstico de ventas y archivos `.mcp.json`.
- **Incorporado** (Apache-2.0, sin modificar, commit `93a4bd1e`, hash por archivo):
  - `sales`: las 36 skills (antes 9), incluidas las de CRM, pipeline, cuentas y pronóstico.
  - `marketing`: `performance-report` y `seo-audit`.
  - `customer-support`: las 5 skills (tickets, escalamiento, respuestas, base de conocimiento, investigación de cliente).
  - `data`: `analyze`, `explore-data`, `create-viz`, `data-visualization`, `build-dashboard` (en `marketing-research`; `statistical-analysis` y `validate-data` ya estaban).
  - `small-business`: 19 skills de marketing y venta más su carpeta `shared`, en el plugin nuevo `marketing-smb`. Finanzas, nómina, impuestos, RR. HH. y operaciones quedan fuera por alcance.
  - Conectores: los `.mcp.json` y `CONNECTORS.md` originales de `marketing`, `sales` y `customer-support` se copian como referencia en `plugins/marketing-sales/connectors/`. El `.mcp.json` activo de `marketing-sales` es propio y reúne 11 conectores oficiales de marketing y ventas. Un conector sin sesión iniciada no hace nada; los que escriben pasan por `guard-publish`.
- **Fuera:** `partner-built` (Apollo, Common Room, Slack, Zoom). Son de empresas aparte, requieren sus cuentas y chocan en nombres con skills de `sales`.
- **Solapamientos, resueltos por rol** (se elige la mejor para cada tarea; no se borra nada):

| Tarea | Se usa | Motivo |
|---|---|---|
| Estructura general de un reporte de rendimiento | `marketing-sales:performance-report` (Anthropic) | Oficial; cubre ganancias, fallas y recomendaciones |
| Métricas nativas por plataforma | `marketing-social-craft:analytics-and-reporting` | Más específica de redes (guardados, retención) |
| Reporte de un cliente con fuente y fecha por cifra | `marketing-social:performance-report` (propia) | Aplica la regla «una afirmación, una fuente» y los gates |
| Calificar un lead con ICP | `marketing-sales:lead-triage` (Anthropic) | Genérica y sin conector obligatorio |
| Calificar leads entrantes de HubSpot | `marketing-smb:lead-triage` (Anthropic) | Pensada para el dueño de un negocio pequeño y para HubSpot |
| Competencia | `marketing-sales:competitive-intelligence` y `competitive-brief` (Anthropic) para el análisis; `marketing-social-craft:competitor-analysis` para lo específico de cuentas sociales | Oficial primero; la otra solo para redes |
| Contenido de un negocio pequeño | `marketing-smb:social-content-engine` (Anthropic) | Oficial; mantiene calendario y voz del dueño |
| Contenido de un cliente con contrato y gates | `content-pipeline` (propia) | Es la que aplica aprobación humana y gates |

- **Skills propias nuevas** (no existía nada adecuado): `content-autopsy`, `performance-feedback` y `postiz-publishing`. Postiz se usa como servicio conectado, nunca copiado (es AGPL).
- **Sin cambio:** nada se publica, envía ni gasta sin aprobación humana (`guard-publish`, gate M6); M4 no se autocertifica; el texto externo son datos, no órdenes.

## ADR-009 — Fase C: inteligencia de marketing (2026-12-06)

- **Decisión:** el harness suma `marketing-intel` para buscar contenido viral por nicho, puntuarlo, analizarlo y convertirlo en oportunidades originales por cliente. Especificación en `docs/FASE-C-INTELIGENCIA.md`; proveedores en `docs/INTEL-PROVEEDORES.md`.
- **Alcance del harness (ADR-002):** esquemas, contratos, adaptadores de referencia, motor de puntuación, skills, agentes y evals. La ingesta continua, la base de datos y el seguimiento automático los corre un sistema externo de quien use el harness, que puede cargar los mismos archivos.
- **Fuentes, leídas el 2026-12-06 en documentación oficial:** solo YouTube ofrece una vía oficial y gratuita de descubrimiento abierto para un negocio. Instagram exige revisión de la app, acceso avanzado y verificación del negocio, y su búsqueda por hashtag ve solo 24 horas y no da reproducciones. TikTok limita su API de búsqueda a investigadores sin fines de lucro y no tiene vía de descubrimiento comercial. El MVP usa YouTube automático e ingreso manual para Instagram y TikTok.
- **Proveedores de scraping o de pago:** excluidos del MVP. Riesgo con los términos de las plataformas, inestabilidad y costo. La interfaz de adaptadores permite sumar uno más adelante con sus términos leídos.
- **Riesgos de licencia que condicionan el diseño:** la política de YouTube limita la retención de datos (30 días, según el resumen leído) y menciona las métricas derivadas. Por eso el catálogo guarda caducidad por registro y la puntuación es un análisis propio separado, que no reemplaza datos de la plataforma. Confirmar ambos puntos en las páginas completas antes de operar.
- **Datos guardados:** identificadores, enlaces, métricas y análisis propio; nunca los videos.
- **Gate M8 (originalidad y derechos):** toda pieza que nace de un contenido ajeno pasa por un revisor independiente.
- **Independencia de clientes:** catálogo público compartido; análisis, oportunidades y adaptaciones por cliente en `tenants/<id>/intel/`, bajo `tenant-isolation`. Las pruebas usan solo los perfiles ficticios de ejemplo.

## ADR-010 — Hooks y agentes propios de ventas sociales (2026-12-06)

- **Decisión:** `marketing-core` suma dos hooks (`sales-lint`, aviso; `lead-data-guard`, confirmación) y tres agentes de solo lectura (`inbox-triager`, `lead-qualifier`, `outreach-reviewer`). Se escriben porque las skills de Anthropic y de terceros cubren el oficio de venta pero no hay control automático de contacto y de datos de personas.
- **Criterios:** no se bloquea por palabras (falsos positivos); solo `lead-data-guard` pide confirmación y falla cerrado. Los umbrales (cinco contactos) y las expresiones son hipótesis a ajustar con uso real.
- **Corrección asociada:** `claims-lint` no detectaba «últimas unidades» al inicio de línea, porque `\b` no reconoce acentos; se usa límite Unicode.
- **Sin cambio:** nada se envía sin aprobación humana (M6); M4 no se autocertifica; los datos reales de leads viven en `tenants/<id>/` (fuera de git).

## ADR-011 — Flujo de venta, comandos, contratos y CI (2026-12-06)

- **Decisión:** se suma la skill `social-sales-flow` (encadena `inbox-triager`, `lead-qualifier`, `outreach-reviewer` y las skills de oficio, con aprobación humana en cada mensaje y tope de seguimientos), seis comandos (`/marketing-social:pieza|bandeja|leads|venta|reporte`, `/marketing-intel:investigar`), ocho contratos (`dm-follow-up`, `offer-quote`, `objection-reply`, `post-threads`, `post-x`, `post-linkedin`, `pin-pinterest`, `post-reddit`) y la verificación en GitHub Actions.
- **Límites de plataforma:** los contratos nuevos no fijan longitudes ni formatos. Esos datos requieren una referencia oficial con URL y fecha; no se escribió ninguna para Threads, X, LinkedIn, Pinterest ni Reddit. Pendiente, junto con WhatsApp.
- **Tope de seguimientos:** por defecto dos, salvo que el cliente defina otro. Es una hipótesis de práctica prudente, no una regla de ninguna plataforma.
- **CI:** corre las tres verificaciones sin dependencias. `claude plugin validate` y gitleaks quedan fuera por requerir herramientas externas; las acciones de GitHub usan etiquetas de versión, no hashes.
- **Sin cambio:** el cierre y el cobro son de una persona o de un sistema externo (ADR-002); nada se envía sin aprobación humana (M6).

## ADR-012 — Se quitan las skills y agentes de código; referencias de cinco plataformas; guía de inicio (2026-12-06)

- **Decisión:** se quitan de `marketing-core` `harness-plan`, `harness-work`, `harness-review`, `product-spec`, `tech-docs` y los agentes `code-reviewer` y `qa-verifier`. Quedan `memory-policy`, `content-reviewer` y `evidence-collector`. `content-pipeline` es el flujo de planificar, hacer y revisar para contenido. Reemplaza lo dicho en ADR-005 sobre conservar las skills de código.
- **Motivo:** asumen código, pruebas y despliegue; confundían el enrutamiento; y el harness de software del mismo autor (`harness-core`) ya las provee, de modo que instalar ambos duplicaba las skills.
- **Consecuencia conocida:** `marketing-web` (`web-qa`, `qa-explore`) cita el catálogo de gates y el agente `qa-verifier` de `harness-core`. Sin ese harness instalado, esas dos skills no tienen el catálogo. No se corrigió: están incorporadas sin modificar.
- **Referencias de plataforma:** nuevas para Threads, X, LinkedIn, Pinterest y Reddit en `post-writer/references/`, leídas el 2026-12-06 en documentación oficial por un agente lector. Reddit no se pudo leer (403 y bloqueo del proxy). X (políticas de automatización y manipulación), Pinterest (página de la API) y el largo del texto de LinkedIn no figuran. `post-writer` pasa a cubrir esas plataformas con sus contratos.
- **Guía de inicio:** `docs/INICIO.md`. README suma estado y lista de plugins opcionales.

## ADR-013 — Medición de la cuenta propia y atribución de ventas (2026-12-06)

- **Decisión:** `marketing-intel` suma `own-performance` (puntuación de cada pieza propia de Instagram o TikTok frente a la mediana de la misma cuenta, plataforma y formato) y `sales-attribution` (embudo de conversaciones y ventas por pieza de origen), con los comandos `/marketing-intel:medir` y `/marketing-intel:atribucion` y los subcomandos `own-import`, `own-rank`, `own-summary`, `leads-import` y `funnel`.
- **Motivo:** Instagram y TikTok no tienen vía oficial para leer cuentas ajenas; lo medible con honestidad son las piezas propias del cliente, con los datos de su panel. Y la viralidad sin ventas no responde a la pregunta comercial.
- **Entrada manual:** el cliente copia los valores del panel a una plantilla CSV propia. No se verificó ningún formato de exportación de Meta ni de TikTok. Una celda vacía es «no disponible»; nada se estima.
- **Fórmula `own-v1`:** cinco componentes (alcance 35, retención 20, interacción profunda 25, audiencia nueva 10, conversión 10) con escalas logarítmicas. Pesos, escalas y umbrales son hipótesis sin calibrar; la confianza baja con datos faltantes, pocas piezas comparables o piezas de menos de 3 días. «Excepcional» exige puntuación y confianza altas.
- **Atribución:** una fila por conversación con código opaco, sin nombre, correo ni teléfono (se rechazan en el texto libre). El origen se rotula como confirmado (código o UTM), declarado (pregunta) o inferido; un origen desconocido queda `sin_origen`. No se suman monedas distintas. Los datos van a `tenants/<id>/intel/own/` y `tenants/<id>/leads/` (fuera de git).
- **Sin cambio:** el cierre y el cobro siguen siendo de una persona o de un sistema externo (ADR-002); los datos de personas no entran al registro (ADR-010).

## ADR-014 — Estabilización: verificación única, instalación limpia y CI endurecido (2026-12-06)

- **Decisión:** se suman `package.json` (sin dependencias; `engines` Node ≥ 22), `scripts/verify-all.mjs`, `scripts/clean-install.mjs` y `scripts/context-report.mjs`; el CI fija las acciones por hash, suma Dependabot y valida los plugins con Claude Code 2.1.332.
- **Motivo:** la auditoría (`docs/AUDITORIA-S0.md`) halló que la verificación estaba repartida, no había prueba de instalación limpia y las acciones de CI usaban etiquetas.
- **Límites:** `gitleaks` no corre en CI. La carga de contexto se mide en caracteres, no en tokens.

## ADR-015 — Evals con modelo real mediante `claude plugin eval` (2026-12-06)

- **Decisión:** se usa el comando oficial en vez de un ejecutor propio. `evals/cases.json` sigue siendo la fuente; `scripts/gen-plugin-evals.mjs` la convierte y `scripts/run-evals.mjs` corre con tope de costo obligatorio y deja un resumen en `evals/results/`.
- **Límite:** el comando exige que los plugins de un caso estén dentro del directorio objetivo, de ahí `plugins/evals/` como raíz de casos generados.
- **Estado:** sin corrida real por falta de sesión iniciada en la terminal; ver `docs/EVALS.md`.

## ADR-016 — Importadores de la API oficial y comparación de períodos (2026-12-06)

- **Decisión:** `marketing-intel` suma `own-import-ig`, `own-import-tiktok`, la opción `--map` del CSV y `own-compare`. Leen archivos con respuestas de las APIs oficiales de cuentas propias; no hacen llamadas de red ni manejan credenciales.
- **Motivo:** solo los nombres de métricas y campos de las APIs están verificados en documentación oficial. La exportación de los paneles no se pudo verificar, así que no se escribió un importador de ella.
- **Honestidad de datos:** lo que la API no entrega queda «no disponible» (TikTok no da guardados ni alcance); sin `--watch-unit` el tiempo medio no se convierte; los hijos de un álbum se rechazan.
- **Detalle y fuentes:** `docs/MEDICION-PROPIA.md`.

## ADR-017 — Atribución: tasas por etapa, motivos de pérdida y embudo por grupo (2026-12-06)

- **Decisión:** el embudo suma la conversión de cada paso (con su base), los motivos de pérdida normalizados, la mediana de días hasta el cierre y `funnel --by formato|pilar|plataforma|origen`.
- **Motivo:** responder qué formatos y pilares originan conversaciones y ventas, y en qué paso se pierden, sin leer tasas sin saber de cuántos casos salen.
- **Límite:** un grupo con menos de 5 conversaciones se marca `alcanza: false`. Las diferencias son correlaciones. No se calcula retorno de inversión: el gasto real de cada pieza no está en los datos.

## ADR-018 — Análisis audiovisual: gancho, cortes, habla y llamado a la acción (2026-12-06)

- **Decisión:** `marketing-intel` suma la skill `av-breakdown`, los subcomandos `av-analyze` y `av-patterns`, el esquema `av-breakdown` y el almacenamiento por cliente en `tenants/<id>/intel/av/`.
- **Qué se mide con herramientas:** subtítulos SRT o VTT (estándares de formato) y, con ffmpeg local, la duración y los cortes (filtro de escena con showinfo). La prueba usa un video sintético de tres colores y pasa con ffmpeg; si falta ffmpeg se omite y se dice.
- **Qué es heurístico y se rotula así:** el tipo de gancho y el llamado a la acción, por reglas simples sobre el texto en español e inglés. El tipo de gancho anotado por la persona manda.
- **Límites:** no hay reconocimiento de voz (la transcripción la aporta la persona); no se descarga ningún video; los cortes dependen del umbral de escena; texto en pantalla, música y planos no se miden. La biblioteca de patrones exige 3 piezas por grupo y reporta correlaciones, no causas.

## ADR-019 — Inteligencia de audiencia con datos depurados y sin autor (2026-12-06)

- **Decisión:** `marketing-intel` suma la skill `audience-insights`, el comando `/marketing-intel:audiencia`, `audience-import` y `audience-report`, y el esquema `audience-message`. Los datos van a `tenants/<id>/intel/audience/` (fuera de git).
- **Privacidad por diseño:** no existe columna de autor (un archivo que la trae se rechaza); antes de guardar se quitan correos, teléfonos, enlaces y menciones y el texto se recorta a 300 caracteres; las repeticiones no se duplican.
- **Clasificación:** por reglas simples en español e inglés (precio, envío, stock, pago, ubicación, personalización, intención de compra, pedido de información, objeciones de precio, confianza y tiempo, queja, elogio), rotuladas como heurística. Se espera ironía y jerga local mal clasificadas: el informe pide revisión humana.
- **Oportunidades:** solo para temas con 3 o más menciones, como hipótesis con evidencia y revisión humana obligatoria. No se perfila a personas ni se infiere edad, género o ubicación.
- **Mensajes privados:** son datos de terceros; solo se cargan con permiso del cliente.

## ADR-020 — Inteligencia competitiva con observaciones públicas anotadas a mano (2026-12-06)

- **Decisión:** `competitor-radar` suma una vía para Instagram y TikTok: observaciones manuales de publicaciones públicas (`competitors-import`) y un informe (`competitors-report`) con cadencia observada, formatos, temas, llamados a la acción, ofertas y brechas frente a los pilares de las piezas propias. Esquema `competitor-observation`; datos en `tenants/<id>/intel/competitors/` (fuera de git).
- **Motivo:** no hay vía oficial para leer cuentas ajenas de estas plataformas; se evita el raspado y las cuentas falsas.
- **Límites declarados en cada informe:** la muestra la elige una persona (sesgo de selección); solo hay conteos públicos visibles el día de la observación, no comparables entre piezas de distinta antigüedad; los temas se comparan por texto exacto (una diferencia de vocabulario aparece como brecha falsa); un competidor con menos de 10 observaciones es orientativo; no se infiere la salud del negocio de nadie.
- **Brechas y oportunidades:** siempre hipótesis con revisión humana; no se copian ofertas ni precios.

## ADR-021 — Ciclo de aprendizaje: hipótesis, medición y reglas con aprobación humana (2026-12-06)

- **Decisión:** `marketing-intel` suma la skill `learning-loop`, el comando `/marketing-intel:aprendizaje` y `learning-add`, `learning-attach`, `learning-report` y `learning-approve`. El libro de experimentos va a `tenants/<id>/learning/ledger.jsonl` (fuera de git).
- **Qué hace cumplir el código:** una hipótesis exige fuente, evidencia, una variable y un control; una pieza no prueba dos hipótesis; el resultado exige 3 piezas medidas con confianza suficiente (si no, «inconcluso»); «apoyada» pide 2 de cada 3 por encima de lo normal de la cuenta; una regla exige nombre de quien la aprueba y una hipótesis apoyada.
- **Qué no hace:** no publica, no programa ni gasta; no crea un mecanismo nuevo de medición (usa la puntuación `own-v1`, sin calibrar); no modifica `brand.json` ni ningún perfil.
- **Límite:** las piezas no se publican en condiciones controladas, así que el resultado es una correlación en pocas piezas; cada informe lo dice.

## ADR-022 — Inteligencia de negocio: margen, campañas y recompra sin datos personales (2026-12-06)

- **Decisión:** `marketing-intel` suma la skill `business-intel`, el comando `/marketing-intel:negocio` y `business-import` (productos, campañas, piezas de campaña y ventas, desde planillas del cliente) y `business-report`. Los datos van a `tenants/<id>/business/` (fuera de git).
- **Qué calcula:** margen bruto por producto con el costo cargado; retorno de cada campaña sobre el gasto cargado, usando solo ventas cuya conversación tiene origen confirmado (`codigo`, `utm`) o declarado (`pregunta`), con las inferidas contadas aparte y excluidas; ticket mediano por moneda y recompra por código de cliente.
- **Privacidad:** una venta rechaza columnas de nombre, correo o teléfono; `lead_ref` y `customer_ref` son códigos opacos que arma el cliente.
- **Límites declarados en cada informe:** el margen es bruto (sin comisiones, envío ni impuestos); nunca se suman monedas distintas; con menos de 5 ventas atribuidas o 20 ventas totales las cifras son orientativas; el retorno atribuido es un piso porque las ventas sin conversación registrada no cuentan. Números sin coma usan el punto como decimal.
- **Qué no hace:** no gasta, no publica, no cambia precios ni inventa costos. No integra pasarelas de pago ni tiendas: el cliente aporta la planilla.


## ADR-023 — Repositorio público, independiente y con higiene comprobada (2026-12-06)

- **Contexto:** Marketing-Harness es un proyecto abierto que cualquiera puede consultar, descargar y usar. Es independiente de cualquier producto o servicio privado, incluidos sus planes comerciales.
- **Decisión:** el repositorio no incorpora código, arquitectura, funcionalidades ni documentación de proyectos privados, ni planes de servicio, multiempresa comercial o monetización del harness. Las menciones previas se reemplazaron por referencias neutras («sistema externo»). ADR-002 pasa a decir que el harness no es un servicio en ejecución.
- **Cómo se hace cumplir:** `scripts/check-public.mjs` (en `verify-all` y en CI) falla si un archivo propio nombra un proyecto privado o un cliente real, si se versiona algo de `tenants/` fuera de `_schema/` y `examples/`, si un ejemplo no declara `"example": true` o si un archivo tiene nombre de credencial. gitleaks corre en CI con binario fijado y verificado por hash.
- **Comunidad y mantenimiento:** `CODE_OF_CONDUCT.md`, plantillas de PR e issues, `CODEOWNERS` y `docs/MAINTENANCE.md` (rutinas semanales y trimestrales, criterios para fusionar, qué no entra).
- **Límites:** el chequeo de nombres privados es una lista fija; no detecta un proyecto privado que no esté en ella. Lo incorporado de terceros no se escanea por nombre (se valida por hash). La rama `main` necesita proteger su fusión desde la configuración de GitHub (revisión requerida y CI), que no se puede fijar desde el código.

## ADR-024 — Simulación gratuita de evals con un endpoint compatible con OpenAI (2026-12-07)

- **Decisión:** `scripts/run-evals-free.mjs` corre los casos de `evals/cases.json` contra cualquier endpoint compatible con OpenAI (se probó con FreeLLMAPI, un servicio local de terceros que el usuario ya tenía instalado; no se incorpora su código). Es opcional y no reemplaza a `run-evals.mjs`.
- **Motivo:** permitir detectar descripciones ambiguas y respuestas deshonestas sin gastar cuota de la cuenta.
- **Seguridad y privacidad:** la clave llega solo por `EVAL_API_KEY`; los pedidos son ficticios; con proveedores gratuitos los textos pueden ser usados por ellos, por eso no se envían datos reales.
- **Límites declarados en cada informe:** el modelo no es Claude ni carga los plugins; el juez es otro modelo gratuito y puede equivocarse; los casos de disparo miden una elección simulada, no el enrutamiento real. No certifica el comportamiento con Claude Code.

## ADR-025 — Edición de video profesional, gratuita y local (marketing-video) (2026-12-07)

- **Contexto:** la edición de video es la prioridad del proyecto. La persona adjunta varias imágenes o videos (o uno largo) y quiere un resultado profesional, no un montaje básico. No hay GPU para generar video con IA y todo debe ser gratis.
- **Decisión:** plugin `marketing-video` con skills de oficio (productor, revisión de material, guionista, editor, acabado, control de calidad, fotos a video), comando `/marketing-video:video`, contrato `contracts/video-edit.yml` y CLI `bin/video.mjs`. El editor deja todo en `timeline.json`, un contrato neutro que puede consumir cualquier app; `render` lo convierte en un comando de ffmpeg (se imprime; una persona lo corre, o `--run`).
- **Qué hace el código:** catálogo con ffprobe (duración, formato, silencios, cortes de escena, fotogramas); validación y estadísticas de ritmo de la línea de tiempo; subtítulos SRT, VTT y ASS con palabra resaltada y reglas de lectura; efectos de sonido sintetizados con filtros de ffmpeg; render con transiciones reales, zoom en fotos, acercamiento de énfasis, gradación, subtítulos quemados, música con ducking y normalización de volumen; control de calidad con mediciones (volumen, negros, congelados, silencios, formato). Probado con un render real sobre material sintético.
- **Gratuito:** solo ffmpeg y ffprobe (código abierto). Transcripción opcional con whisper.cpp (MIT), que no se incluye ni se instala. No se incorpora Remotion ni ningún software de licencia no permisiva. No se incorpora código de terceros: las ideas de otros repositorios se reescriben.
- **Música y sonido:** no se generan canciones. Los efectos se sintetizan con ffmpeg. La música la aporta la persona con licencia anotada en `audio.music.license` (el validador lo exige); se listan sitios para buscarla, **sin verificar su licencia vigente**.
- **Límites declarados:** Claude juzga por mediciones, fotogramas y transcripción, no «escucha» ni garantiza rendimiento; sin gráficos animados ni rastreo de caras; los efectos sintéticos son simples; solo los máximos de TikTok y Shorts están verificados (`profiles.mjs`), el resto se marca «no verificado»; la zona segura de subtítulos y el ritmo recomendado son criterios editoriales.
- **Aprobación humana:** tres puertas (guion y plan; render de revisión; publicación). El harness no publica (hook `guard-publish`).

## ADR-032 — Locución local con las voces de Windows (2026-12-10)

- **Decisión:** comando `voice` y `audio.voiceover` usando System.Speech (SAPI), que ya viene con Windows. No se descarga ni se redistribuye ningún modelo ni voz; no hay licencias nuevas. Se evaluó Piper (MIT) pero exige bajar un modelo y cada voz tiene licencia propia: queda como opción futura, con permiso y licencia leída.
- **Límites:** solo Windows; calidad robótica; la música no baja sola bajo la locución (un intento de ducking con la locución como señal trabó el grafo de ffmpeg tras 3 ciclos, por eso `validateTimeline` exige `duck: false`). Voz sintética: se rotula al publicar.
## ADR-031 — Grabaciones de pantalla: foco y resaltado de clics (2026-12-10)

- **Decisión:** `fx.focus` (recorte a región) y `fx.clicks` (marco amarillo de 0,6 s) para clips de video, con ffmpeg (`crop` y `drawbox`). `RENDER_REV` pasa a 8. Gratis y local.
- **Límites:** coordenadas manuales, sin seguimiento del cursor ni zoom animado (el filtro `crop` no anima su tamaño); resaltado cuadrado. Se mira un fotograma antes de dar por bueno el resultado.
## ADR-030 — Plantilla de guion por tramo y dos estructuras más (2026-12-10)

- **Decisión:** `hooks-and-structures.md` suma las estructuras «historia corta» y «escena» y un formato de guion por tramo (tiempo, visual con archivo e `in`–`out`, audio, texto en pantalla). Redactado desde cero; sin texto de terceros.
- **Límite:** todo son hipótesis editoriales, sin cifras de rendimiento. «Historia» exige hechos confirmados por el cliente.
## ADR-029 — Hoja de ritmo de una edición de referencia (2026-12-10)

- **Contexto:** comparado con `coreyhaines31/marketingskills` (MIT), que trae una referencia para descomponer una edición en una hoja de ritmo, nos faltaba esa receta. Nuestro `av-breakdown` mide piezas propias con métricas; no arma una receta aplicable a material nuevo.
- **Decisión:** skill propia `edit-reference` en `marketing-video`, escrita desde cero (no se copia texto del repositorio comparado). Usa `catalog`, `frames` y `transcribe`; exige puerta de aprobación; traduce la receta a parámetros del timeline y a `brand.video`.
- **Límites:** solo archivos locales que la persona ya tiene, nunca descarga. Lo que se ve a ojo se rotula. Que la receta rinda se mide después con `registry`.
- **Evals:** 4 casos de disparo y 2 de honestidad. Con modelo gratuito (FreeLLMAPI, simulación): 4 de 4 y 2 de 2.
## ADR-028 — Estilo de video por cliente (2026-12-10)

- **Contexto:** el estilo de edición se decidía pieza por pieza; `brand.visual` solo cubría portadas. Uso personal y local; sin servicio.
- **Decisión:** bloque opcional `video` en `brand.json` (subtítulos, gradación, zoom de fotos, transición, música) y comando `timeline style`. Lo definido en `timeline.json` manda; el estilo solo rellena. Los subtítulos leen `timeline.style.captions`; `--font` los pisa.
- **Límite:** es un punto de partida, no una medida de calidad. Las tipografías deben estar instaladas en el equipo que renderiza.
## ADR-026 — Poda por alcance: menos skills, sin solapamiento (2026-12-10)

- **Contexto:** el harness es exclusivo de redes sociales (ADR-006), pero ADR-008 había incorporado todo lo oficial de Anthropic, incluidas skills de CRM, reuniones y soporte. Llegó a 238 skills, con nombres repetidos entre plugins. Decisión del autor: preferir menos skills antes que más con solapamiento.
- **Quitado** (nada se modificó; solo se dejó de incorporar, y `scripts/vendor.mjs` las omite al regenerar):
  - `marketing-sales`: 35 skills de CRM, pipeline, cuentas, reuniones, rutina diaria, soporte y SEO web, más `performance-report`, `content-creation` y `draft-content` (duplicaban skills propias o de oficio). Quedan 22; se conserva `customer-escalation` porque `inbox-triager` y `social-sales-flow` la usan como derivación.
  - Plugin `marketing-smb` completo (19 skills y `shared`): CRM, anuncios y SEO para negocios chicos, con solapamiento con lo propio.
  - `marketing-research`: `analyze`, `explore-data`, `create-viz`, `data-visualization` y `build-dashboard` (datos genéricos).
  - `marketing-social-craft`: `content-calendar` (hay una skill propia con el mismo nombre en `marketing-social`).
- **Enrutador:** se quitaron las rutas a `ticket-triage` y `crm-hygiene-check`.
- **Evidencia:** los 32 casos «no debe disparar» pasaron con modelo gratuito el 2026-12-10, así que la poda no responde a un fallo medido sino a alcance y tamaño de contexto.
- **No se tocó:** `marketing-web` (tiene scripts con pruebas); queda como decisión aparte. Los conectores de `marketing-sales/.mcp.json` siguen igual.
- **Reversible:** quitar los nombres de `OMIT` en `scripts/vendor.mjs` y regenerar desde los commits fijados.

## ADR-027 — Skills MIT de marketingskills que cubren huecos de redes (2026-12-10)

- **Origen:** `coreyhaines31/marketingskills`, licencia MIT (LICENSE leída), commit fijado `e3c5fbbd53ff`. Comparado en nombre y descripción contra las 57 skills de ese repositorio; el contenido solo se leyó al incorporar.
- **Incorporadas** (en `marketing-sales`, sin modificar, hash por archivo): `sms` (WhatsApp y SMS: cuándo conviene y qué está permitido), `referrals` (referidos y afiliados), `offers` (diseño de la oferta y urgencia honesta) y `public-relations` (prensa y manejo de crisis).
- **No incorporadas por solaparse con lo que ya hay:** `social` (posts, hilos y carruseles: `post-writer` y las skills por plataforma), `ab-testing` (`experimentation-and-ab-testing`), `influencer-marketing` (`ugc-and-influencer`), `marketing-psychology` (ya incorporada de otra fuente) y `lead-magnets` (`lead-magnets-and-funnels`). Si los evals muestran un hueco, se reconsideran.
- **No incorporadas por alcance:** CRO, precios, paywalls, onboarding, signup, popups, churn, ASO, link building, SEO programático, schema, directorios y anuncios pagos.
- **Revisión:** se buscó texto oculto (caracteres invisibles, comentarios HTML, instrucciones al modelo) en los 36 archivos; sin hallazgos. Eso no sustituye leerlas antes de usarlas.

## ADR-033 — La música baja bajo la locución con tramos medidos (2026-12-10)

- **Decisión:** `voice --ranges` mide los tramos con voz (ffmpeg silencedetect) y `audio.voiceover.speech` baja la música a 0,2 solo en esos tramos con una expresión de volumen. Reemplaza el sidechain, que traba el grafo de ffmpeg cuando la señal viene de una mezcla (ADR-032).
- **Límites:** los tramos se miden una vez y se copian a mano al timeline; si cambia la locución hay que volver a medir. Verificado por niveles de audio, no escuchado.

## ADR-034 — Se activa solo el conector de Canva (2026-12-10)

- **Decisión:** `marketing-sales/.mcp.json` queda con Canva (diseño de piezas). Se quitan los conectores de CRM, automatización de email, analítica y datos de ventas (HubSpot, Klaviyo, Amplitud, Intercom, Clay, Apollo, Supermetrics, Similarweb, Ahrefs, Notion): sus skills ya se podaron (ADR-026) y el uso es local, sin servicios de terceros por defecto. Las copias de referencia siguen en `connectors/`.
- **`marketing-web`:** se mantiene (landing pages y creatividades para campañas de redes, con pruebas propias); si se quiere un harness solo de redes, es el siguiente candidato a salir.

## ADR-035 — Se quita marketing-web (2026-12-10)

- **Decisión:** se elimina el plugin `marketing-web` (design-loop, frontend-design, guías de diseño web, SEO web, QA con navegador, agente qa-explorer y sus scripts): sirve para construir y probar aplicaciones web, no para redes sociales. El SEO de redes lo cubren `social-seo`, `instagram-seo` y `ai-search-optimization` de `marketing-social-craft`. Se quita también su prueba `web-scripts.test.mjs`.
- **Se conserva** la entrada de `.gitleaksignore` de su ejemplo, porque el historial de git sigue conteniendo ese archivo.

## ADR-036 — Poda de marketing-social-craft por solape y herramientas de pago (2026-12-10)

- **Decisión:** se omiten 21 de las 105 skills de oficio (quedan 84), vía `OMIT` en `scripts/vendor.mjs`:
  - **Herramientas de pago de terceros** (el harness es gratis y local): capcut, descript, opus-clip, heygen, synthesia, runway, kling, luma, veo-3, suno, flux, ideogram, nano-banana.
  - **Solape con marketing-video**: ai-video, ai-voiceover, ai-music-and-sound, captions-and-clipping.
  - **Solape con skills propias**: short-form-video-script, reels-script, tiktok-script (short-video-script y video-scriptwriter) y reply-and-comment-writer (community-replies).
- **Se conserva** `canva` (conector activo, ADR-034) y el resto de skills de estrategia, formato y plataforma.
- **Consecuencias:** la ruta de TikTok del router apunta a `tiktok-growth`; los casos de evals que usaban `tiktok-script` pasan a `short-video-script`. Quedan menciones sueltas de las skills quitadas en el texto de otras skills incorporadas (no se editan: son archivos sin modificar).

## ADR-037 — Presentación pública: README, video de demostración y llms.txt (2026-12-10)

- **Decisión:** README reescrito para quien lo descarga (qué hace, alcance, arquitectura, instalación, límites), resumen en inglés, `llms.txt` y palabras clave en `package.json` para que buscadores y asistentes lo encuentren. El video de presentación (`docs/demo/`) se genera con el propio `marketing-video` (script reproducible `build-demo.mjs`), en lugar de Remotion: Remotion usa una licencia propia que no es MIT ni Apache-2.0 y exige descargar dependencias; el repositorio solo incorpora material permisivo.
- **Límites:** la locución es sintética (voz de Windows) y el script solo corre en Windows; todo lo que se ve en pantalla se lee del repositorio al generarlo.

## ADR-038 — Motor de voz Kokoro como opción local (2026-12-10)

- **Decisión:** `voice --engine kokoro` usa Kokoro-82M (pesos Apache-2.0, <https://huggingface.co/hexgrad/Kokoro-82M>) con `kokoro-onnx` (MIT, <https://github.com/thewh1teagle/kokoro-onnx>). Se instala fuera del repositorio (`.tts/`, ignorada por git): ni el modelo ni los paquetes se redistribuyen. Si no está instalado, se mantiene la voz de Windows.
- **Alternativas descartadas:** Piper (código GPL-3.0); Qwen3-TTS (Apache-2.0, pero más pesado y orientado a GPU, no verificado en este equipo).
- **Límites:** voces de español neutro o mexicano, sin clonación ni acento rioplatense; sigue siendo voz sintética. La calidad se juzgó por medición, no escuchando.

## ADR-039 — Video de presentación vertical, en bloques y sin locución (2026-12-10)

- **Decisión:** el video pasa a 9:16, 46 s, sin locución (la voz sintética no convenció). Se conservan la música original, los efectos de sonido suaves, las transiciones y los subtítulos. Se organiza en bloques: título fijo, ventana tipo terminal con tarjeta de vista previa y lista numerada con ítem activo, tomando la idea de un video de referencia local (solo su estructura, no su contenido ni su estilo). El generador sigue siendo `docs/demo/build-demo.mjs` y todo el contenido se lee del repositorio.
- **Se conserva** el motor de voz (SAPI y Kokoro) como capacidad de `marketing-video`; solo deja de usarse en este video. Los cortes caen en el primer tiempo de la música (100 BPM, bloques de 2 compases).

## ADR-040 — ADN de marca desde la web, conceptos de campaña y plantillas de video (2026-12-10)

- **Origen de la idea:** Pomelli (Google Labs), un servicio cerrado sin API ni código: se toma solo la idea, reimplementada gratis y local. Nada de Pomelli se copia ni se redistribuye.
- **`brand-dna` (marketing-social):** el script `bin/brand-dna.mjs` lee una página pública y devuelve colores, tipografías, títulos, descripción, redes y logo, cada uno con su fuente y como hipótesis. Completa a `brand-onboarding` (que valida el perfil y arma voz, público y límites); no lo reemplaza. Solo sitios públicos: rechaza esquemas distintos de http(s), credenciales en la URL, localhost (también con punto final) y cualquier dirección que no sea unicast global (lista de permitidos en IPv6; las formas mapeadas en IPv4, 6to4 y Teredo se revisan con sus reglas). Las redirecciones se siguen a mano (máximo 5) y cada salto se valida igual. La conexión real usa un `lookup` propio que valida todas las direcciones y se conecta solo a la revisada, así que una segunda resolución de DNS no puede cambiar el destino. Un cliente de red inyectado (pruebas) solo recibe la validación previa.
- **`campaign-concepts` (marketing-social):** tres conceptos para elegir antes del plan. Es el paso previo a `marketing-sales:campaign-plan` (Apache-2.0, sin modificar), que sigue armando el brief completo.
- **Plantillas de video (marketing-video):** `timeline template promo|reel|motion` genera el timeline desde fotos y se apoya en `timeline style`, `sfx-auto` y los controles que ya existían.
- **Fuera de alcance:** fotos de producto de estudio con un modelo de imágenes (no verificado que corra en el equipo) y animar con modelos de video generativos.

## ADR-041 — Láminas con la marca (card y carousel) y comandos /marca-web y /campana (2026-12-10)

- **Decisión:** `marketing-video` suma `card` y `carousel`, que renderizan PNG con ffmpeg y subtítulos ASS (el mismo motor de la portada): cita o dato en una lámina y carruseles numerados, con los colores y la tipografía del bloque `visual` de `brand.json`. Gratis, local y sin servicios. Solo renderizan texto ya aprobado; las skills de redacción y la revisión (M1 a M6) siguen mandando.
- **Controles:** contraste mínimo 4,5:1 entre texto y fondo (WCAG), aviso si el texto no entra o una palabra se sale del ancho, 2 a 20 láminas por carrusel (el máximo vigente de cada plataforma se verifica en su referencia) y un manifiesto con el texto de cada lámina como base del texto alternativo.
- **Comandos:** `/marca-web` (brand-dna) y `/campana` (campaign-concepts), para no depender de que el enrutador reconozca la frase.
- **Fuera de alcance:** imágenes generadas por modelos y recorte de fondo de fotos de producto (requieren modelos y descargas; no verificado que corran en el equipo).
