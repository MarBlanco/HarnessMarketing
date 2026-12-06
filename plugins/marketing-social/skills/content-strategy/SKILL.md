---
name: content-strategy
description: Definir la estrategia de contenido de un cliente en redes - objetivos medibles, pilares de contenido, rol de cada plataforma (Instagram, Facebook, TikTok, YouTube, WhatsApp) y KPIs con fecha de evaluación. Usar al empezar un cliente (después de brand-onboarding), al replantear qué publicar, cuando los resultados no acompañan o cuando se pide un plan trimestral. No arma el calendario día por día (content-calendar) ni escribe las piezas (post-writer, short-video-script, youtube-metadata).
---

# Content strategy

Una estrategia corta, verificable y específica del cliente. Si cabe en una página, está bien.

## Antes de empezar

1. Leé `tenants/<cliente>/brand.json`. Si falta o está sin revisar, ejecutá `brand-onboarding`.
2. Pedí al cliente su situación actual con datos propios: seguidores, publicaciones recientes, qué funcionó, objetivos de negocio. Lo que no tenga lo marcás `[hipótesis]`.
3. Si hace falta mirar el mercado o la competencia, usá `market-research`, `web-research` o `competitive-brief` (plugin `harness-research`) y citá la fuente con fecha. No dupliques esa investigación acá.

## Proceso

1. **Objetivo de negocio → objetivo de contenido.** Un objetivo principal por cliente y período (por ejemplo: más consultas por WhatsApp). Cada objetivo con métrica, valor de partida y fecha de evaluación. Si no hay valor de partida, el primer paso es medirlo.
2. **Pilares.** Tres a cinco temas que la marca puede sostener con material real: qué aporta cada uno, a qué segmento le habla y qué prueba tiene el cliente (productos, procesos, casos reales con permiso).
3. **Rol por plataforma.** Para cada plataforma activa del cliente: para qué sirve (descubrir, comunidad, convertir, atender), formatos que usará, frecuencia sostenible. Las plataformas inactivas se dejan fuera con una línea de motivo.
4. **Embudo mínimo.** Qué hace una persona desde que ve una pieza hasta que consulta o compra; dónde se pierde. Un solo destino principal por pieza.
5. **KPIs.** Pocos, con definición exacta, fuente del dato y frecuencia. Los números de plataformas salen de sus paneles; no se estiman. Ver [references/pillars-and-kpis.md](references/pillars-and-kpis.md).
6. **Riesgos y límites.** Lo que `limits` del cliente impone, temas que requieren revisión humana y dependencias (stock, permisos de imagen, consentimiento para WhatsApp).

## Salida

Documento `tenants/<cliente>/estrategia.md` con: objetivo, pilares, rol por plataforma, KPIs con fecha de evaluación, supuestos marcados `[hipótesis]` y riesgos. Termina con «Qué decidimos no hacer» (una lista corta).

## Reglas

- No inventes benchmarks ni cifras del sector. Si usás un dato externo, `[fuente: nombre, URL, fecha]`.
- No prometas resultados. Una estrategia define hipótesis a probar y cómo se sabrá si funcionó.
- Sin duplicar: la investigación de mercado y de competidores es de `harness-research`.
- Nada se publica ni se contrata por esta skill.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:social-strategy`
- `marketing-social-craft:content-pillars`
- `marketing-social-craft:goals-and-kpis`
- `marketing-social-craft:audience-research`
