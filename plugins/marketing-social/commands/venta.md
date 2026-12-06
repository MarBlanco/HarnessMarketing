---
description: Avanzar una venta que nace en redes: responder, revisar, aprobar y hacer el seguimiento con tope
argument-hint: "<lead o conversación y qué se quiere lograr>"
---

Usá la skill `marketing-social:social-sales-flow` para avanzar `$ARGUMENTS`.

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es y cargá `tenants/<id>/brand.json`. Si no hay perfil validado, usá `brand-onboarding` primero.

Cada mensaje saliente pasa por `marketing-core:outreach-reviewer` y por aprobación humana. No contactes a quien no escribió ni dio permiso, no cobres y no envíes nada.
