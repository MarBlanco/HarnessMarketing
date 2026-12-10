---
description: Sacar el ADN de marca (colores, tipografías, descripción y redes) del sitio web público de un cliente y dejar un borrador de perfil
argument-hint: "<URL pública del cliente>"
---

Usá la skill `marketing-social:brand-dna` con `$ARGUMENTS` (la URL pública del sitio del propio cliente).

Cliente activo: la variable de entorno `MARKETING_TENANT`; si no está definida, preguntá cuál es. Todo lo que salga es una hipótesis con su fuente: se confirma con el cliente y se completa con `brand-onboarding` (voz, público, límites). El perfil queda en `status: "borrador"`. No guardes credenciales ni inicies sesión en ningún sitio.
