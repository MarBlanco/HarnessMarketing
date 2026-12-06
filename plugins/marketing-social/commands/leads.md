---
description: Calificar y priorizar leads que llegaron por redes, con evidencia y siguiente paso
argument-hint: "<leads o conversaciones, o la carpeta tenants/<id>/leads/>"
---

Calificá los leads de `$ARGUMENTS` con el agente `marketing-core:lead-qualifier` y la skill `marketing-sales:lead-triage`.

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es y cargá `tenants/<id>/brand.json`. Si no hay perfil validado, usá `brand-onboarding` primero.

Separar observado, inferido y faltante. No copies correos ni teléfonos al resultado y no inventes intención. No envíes mensajes.
