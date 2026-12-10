# Guion del video de presentación

Video vertical 9:16 de 34 s, **sin audio**: el mensaje va en pantalla. La estructura toma la idea de las listas de bloques que se resaltan de a uno: un título fijo arriba, una ventana tipo terminal con una tarjeta de vista previa que cambia en cada bloque, una lista numerada con el ítem activo resaltado y una barra de progreso. Los cortes entre bloques son secos y el movimiento va dentro de cada bloque (entradas deslizadas, líneas que aparecen una por una, barra de selección que baja). Todo el contenido se lee del repositorio o de comandos reales al generar el video (`build-demo.mjs`).

| Tiempo | Bloque | En pantalla (contenido real) |
|---|---|---|
| 0:00 | Intro | MARKETING HARNESS, «un equipo de marketing para redes, dentro de Claude Code» y el comando de instalación |
| 0:03 | 01 Marca | `/brand-onboarding` y el JSON de un cliente de ejemplo (`tenants/examples/tienda-regalos.json`) |
| 0:06 | 02 Contratos | `contracts/`: un contrato por formato de pieza |
| 0:10 | 03 Revisión | `content-review`: controles M1 a M8 |
| 0:13 | 04 Aprobación | cabecera de `hooks/guard-publish.mjs`: qué pide confirmar |
| 0:17 | 05 Ventas | cabecera de `hooks/sales-lint.mjs`: qué avisa en mensajes de venta |
| 0:20 | 06 Video | comandos del módulo `marketing-video` |
| 0:23 | 07 Inteligencia | comandos de `marketing-intel` |
| 0:27 | 08 Verificación | salida real de `node scripts/verify-all.mjs` |
| 0:30 | Cierre | PROBALO, gratis y abierto: `git clone`, Apache-2.0, nada se publica sin aprobación |

Honestidad: no hay métricas de resultados ni testimonios (no existen). Las cifras (skills, agentes, contratos) son conteos del repositorio.
