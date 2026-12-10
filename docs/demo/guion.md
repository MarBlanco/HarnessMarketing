# Guion del video de presentación

Video vertical 9:16 de 46 s, **sin locución**: el mensaje va en pantalla y en subtítulos, con música original generada con ffmpeg (La menor, Fa, Do, Sol a 100 BPM), efectos de sonido suaves en cada corte y transiciones entre bloques. La estructura toma la idea de las listas de bloques que se resaltan de a uno: un título fijo arriba, una ventana tipo terminal con una tarjeta de vista previa que cambia en cada bloque, una lista numerada con el ítem activo resaltado y una barra de progreso. Las transiciones caen en el primer tiempo de la música y el movimiento va también dentro de cada bloque (entradas deslizadas, líneas que aparecen una por una, barra de selección que baja). Todo el contenido se lee del repositorio o de comandos reales al generar el video (`build-demo.mjs`).

| Bloque | En pantalla (contenido real) |
|---|---|
| Intro | MARKETING HARNESS, «un equipo de marketing para redes, dentro de Claude Code» y el comando de instalación |
| 01 Marca | `/brand-onboarding` y el JSON de un cliente de ejemplo (`tenants/examples/tienda-regalos.json`) |
| 02 Contratos | `contracts/`: un contrato por formato de pieza |
| 03 Revisión | `content-review`: controles M1 a M8 |
| 04 Aprobación | cabecera de `hooks/guard-publish.mjs`: qué pide confirmar |
| 05 Ventas | cabecera de `hooks/sales-lint.mjs`: qué avisa en mensajes de venta |
| 06 Video | comandos del módulo `marketing-video` |
| 07 Inteligencia | comandos de `marketing-intel` |
| 08 Verificación | salida real de `node scripts/verify-all.mjs` |
| Cierre | PROBALO, gratis y abierto: `git clone`, Apache-2.0, nada se publica sin aprobación |

Honestidad: no hay métricas de resultados ni testimonios (no existen). Las cifras (skills, agentes, contratos) son conteos del repositorio.
