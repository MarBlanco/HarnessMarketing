---
name: content-calendar
description: Armar y mantener el calendario de contenido de un cliente por plataforma (Instagram, Facebook, TikTok, YouTube, WhatsApp) con el estado de cada pieza - idea, borrador, en revisión, aprobada, programada, publicada, medida. Usar para planificar una semana o un mes, reprogramar, ver qué falta aprobar o ordenar ideas sueltas. Requiere estrategia previa (content-strategy). No redacta las piezas (post-writer, short-video-script, youtube-metadata, whatsapp-messages) y no publica nada.
---

# Content calendar

El calendario es una tabla con estado, no una lista de deseos. Cada fila es una pieza con dueño, formato y fecha.

## Antes de empezar

1. `tenants/<cliente>/brand.json` (frecuencias en `channels[].cadencePerWeek`, límites) y `tenants/<cliente>/estrategia.md`. Si no existen, `brand-onboarding` y `content-strategy` primero.
2. Material real disponible esta semana o mes: fotos, productos, eventos, fechas del negocio. Sin material no se agenda una pieza.

## Proceso

1. **Capacidad.** Cuántas piezas por plataforma puede sostener el cliente según `cadencePerWeek`. No se supera.
2. **Distribución por pilar.** Repartí las piezas entre los pilares de la estrategia; ningún pilar queda en cero ni ocupa más de la mitad.
3. **Fechas del negocio.** Fechas comerciales y eventos que el cliente confirme. No agregues fechas por tu cuenta sin marcarlas `[hipótesis]`.
4. **Un formato por contrato.** Cada fila usa un formato definido en `contracts/` (`post-ig`, `post-fb`, `reel-tiktok`, `video-youtube`, `whatsapp-msg`). Un contenido que va a varias plataformas son filas separadas, cada una con su adaptación.
5. **Estado y siguiente paso.** Cada fila lleva estado, responsable y qué falta para avanzar.
6. **Horarios.** Se proponen a partir de los datos del panel del cliente si los hay. Sin datos propios, quedan como `[hipótesis]` y se prueban, no se afirman. No cites «mejores horarios» sin fuente.

El formato de la tabla y los estados están en [references/calendar-format.md](references/calendar-format.md).

## Salida

`tenants/<cliente>/calendario.md` con la tabla y, debajo, tres listas: qué espera aprobación, qué está bloqueado y por qué, y qué se midió ya.

## Reglas

- **Programada** significa «cargada con aprobación humana»; esta skill no programa ni publica. El paso a programada ocurre fuera, con la aprobación registrada.
- No se agenda una pieza con promoción, precio o plazo si el cliente no confirmó el dato (`limits.neverMention`).
- Una pieza sin material o sin aprobador no pasa de «idea».
- Mantené el calendario corto: más de 4 semanas por delante envejece rápido.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:batch-content-plan`
- `marketing-social-craft:scheduling-and-queue`
- `marketing-social-craft:seasonal-and-moment-marketing`
