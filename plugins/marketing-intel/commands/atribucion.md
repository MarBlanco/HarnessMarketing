---
description: Atribuir conversaciones y ventas a las piezas que las originaron y ver el embudo social de un cliente
argument-hint: "<cliente y período o archivo con las conversaciones>"
---

Usá la skill `marketing-intel:sales-attribution` para analizar `$ARGUMENTS`.

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es. Las conversaciones se registran con un código opaco, sin nombre, correo ni teléfono. Rotulá cada origen como confirmado, declarado o inferido y no completes un origen que no se conoce.
