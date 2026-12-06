---
name: sales-attribution
description: Atribuir conversaciones y ventas que nacen en Instagram y TikTok a la pieza que las originó, y armar el embudo social del cliente (conversaciones, respuestas, calificadas, ofertas, ganadas, tiempo de primera respuesta, ingresos por moneda y por pieza) separando el origen confirmado, el declarado y el inferido. Usar cuando se quiere saber qué piezas generan consultas y ventas y no solo vistas, al definir cómo registrar el origen de cada lead, o al revisar el rendimiento comercial del contenido. Registra con un código opaco, sin datos personales; no inventa orígenes, no suma monedas distintas y no cierra ventas.
---

# Sales attribution

Las vistas no pagan las cuentas. Esta skill une cada conversación de venta con la pieza que la originó y mide qué pasó después. Lo más importante es **no completar lo que no se sabe**: un origen inventado arruina todas las decisiones que vienen detrás.

## Cómo se sabe de dónde vino una conversación

| Origen (`origin_via`) | Cómo se obtiene | Confianza |
|---|---|---|
| `codigo` | La pieza pide escribir una palabra o código propio (p. ej. «escribinos REEL12») y la persona lo dice | Confirmado |
| `utm` | El enlace de la pieza lleva parámetros UTM o un código propio y la conversación llega por ese enlace | Confirmado |
| `pregunta` | Se le pregunta a la persona «¿cómo nos conociste?» y lo dice | Declarado |
| `inferido` | Se deduce por el momento o el contexto | No es dato: se rotula y no se suma al reparto confirmado |
| `sin_origen` | No se sabe | Se deja así |

Definí con el cliente un código por pieza **antes** de publicar (en el calendario) y pedí la pregunta de origen en la primera respuesta. Un origen que no se pudo averiguar queda `sin_origen`: nunca se asigna a la pieza más probable.

## Antes de empezar

1. Cliente activo (`MARKETING_TENANT`).
2. Las piezas propias cargadas con `own-performance` (para cruzar vistas, formato y pilar). Sin ellas, el reparto por pieza se hace sin esos datos.
3. Las conversaciones en la plantilla [references/plantilla-leads.csv](references/plantilla-leads.csv). `lead_ref` es un **código opaco** (L-0001): nunca nombre, correo, teléfono ni usuario. El contacto real vive en el sistema del cliente. El texto libre (`lost_reason`) tampoco admite correos ni teléfonos.
4. `origin_post_id` con el formato `plataforma:id` de la pieza propia, p. ej. `instagram:ABC123`.

## Proceso

1. **Cargá:** `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs leads-import <archivo.csv> --tenant <cliente> --root .` Una conversación que avanza se reemplaza por su código. Se guarda en `tenants/<cliente>/leads/attribution.jsonl`, fuera de git.
2. **Embudo:** `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs funnel --tenant <cliente> --root . [--since AAAA-MM-DD]`. Por grupo: `--by formato|pilar|plataforma|origen` (un grupo con menos de 5 conversaciones no concluye). El resultado incluye la tasa de cada paso con su base, los motivos de pérdida y la mediana de días hasta el cierre.
3. **Presentá:** conversaciones, respondidas, calificadas, con oferta, ganadas, perdidas, abiertas, tasa de cierre, mediana de la primera respuesta, ingresos **por moneda**, porcentaje de origen confirmado y el reparto por pieza (con conversaciones cada 1.000 vistas). Incluí siempre los `avisos`.
4. **Decisiones** que sí se pueden tomar: qué piezas generan conversaciones y no solo vistas; si la demora de respuesta pierde ventas; en qué etapa se cae la gente. Con menos de 10 conversaciones o menos de la mitad con origen confirmado, se dice que es orientativo.

## Reglas

- Sin datos personales en el registro. Si la persona pide guardar nombres o teléfonos aquí, no se hace: va al sistema del cliente (`tenants/<id>/leads/` solo para datos que el hook `lead-data-guard` permite y con permiso de las personas).
- No se asigna origen a una conversación que no lo tiene. `inferido` se muestra aparte y no cuenta como confirmado.
- No se suman monedas distintas. No se calcula «retorno de inversión» sin el gasto real de la pieza.
- Una venta atribuida a una pieza no prueba que la pieza la causó: pudo haber otros contactos. Se dice «originó la conversación», no «generó la venta».
- Esta skill no responde, no cierra, no cobra ni actualiza ningún CRM. El flujo de venta es `social-sales-flow`.

## Skills de oficio

- `marketing-social:social-sales-flow`, `marketing-social:performance-feedback`
- `marketing-sales:performance-report`, `marketing-social-craft:link-in-bio-and-traffic`
