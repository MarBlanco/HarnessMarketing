---
description: Armar el reporte de rendimiento de un período y los aprendizajes para el próximo
argument-hint: "<cliente, período y datos exportados>"
---

Usá `marketing-social:performance-report` con los datos de `$ARGUMENTS` y después `marketing-social:performance-feedback` para dejar hasta tres pruebas.

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es y cargá `tenants/<id>/brand.json`. Si no hay perfil validado, usá `brand-onboarding` primero.

Solo datos aportados o exportados de los paneles, con período y fecha de extracción. No estimes métricas ni inventes causas.
