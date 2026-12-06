---
description: Producir una pieza de redes de principio a fin, con revisión independiente y paquete para aprobar
argument-hint: "<qué pieza, plataforma y objetivo>"
---

Usá la skill `marketing-social:content-pipeline` para producir lo que pide `$ARGUMENTS`.

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es y cargá `tenants/<id>/brand.json`. Si no hay perfil validado, usá `brand-onboarding` primero.

Si `$ARGUMENTS` está vacío, preguntá formato, plataforma y objetivo antes de empezar. Revisión independiente (M1 a M4), hasta 3 vueltas de corrección y paquete para aprobación humana (M6). No publiques ni envíes nada.
