---
description: Buscar contenido que rindió de forma excepcional en un nicho y puntuarlo
argument-hint: "<nicho o palabras clave, país, plataforma>"
---

Usá `marketing-intel:viral-finder` y después `marketing-intel:virality-score` para investigar `$ARGUMENTS`.

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es y cargá `tenants/<id>/brand.json`. Si no hay perfil validado, usá `brand-onboarding` primero.

YouTube solo con la clave del operador en `YOUTUBE_API_KEY` (nunca la pidas por chat); Instagram y TikTok por carga manual. Sin scraping. Todo número lleva fuente y fecha; los datos de plataformas caducan según su política.
