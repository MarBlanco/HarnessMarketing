---
name: whatsapp-messages
description: Redactar mensajes de WhatsApp Business para un cliente - plantillas para mensajes iniciados por la empresa, respuestas dentro de la ventana de atención, seguimientos y mensajes de bienvenida - respetando consentimiento, baja y las reglas de la plataforma, según el contrato whatsapp-msg. Usar para preparar plantillas, guiones de atención o flujos de consulta. No hace difusiones masivas sin revisión humana, no envía mensajes ni usa listas de contactos, y no responde comentarios de redes (community-replies).
---

# WhatsApp messages

WhatsApp es un canal de conversación con reglas propias y de alto riesgo: un mensaje a la persona equivocada o sin permiso es un problema real.

## Antes de empezar

1. `tenants/<cliente>/brand.json` (voz, `locale`, `limits`) y el contrato `contracts/whatsapp-msg.yaml`.
2. Tipo de mensaje y base del contacto: ¿escribió primero la persona, o la empresa inicia el contacto? ¿Hay consentimiento (opt-in) y de dónde viene?
3. Reglas verificadas: [references/whatsapp.md](references/whatsapp.md). Si dicen «PENDIENTE», no afirmes plazos de ventana, categorías ni límites.
4. Datos del cliente para cualquier precio, stock o plazo (`[dato del cliente]`).

## Proceso

1. **Clasificá el mensaje:** respuesta a una consulta, plantilla iniciada por la empresa o seguimiento. El tipo decide qué reglas aplican.
2. **Consentimiento.** Para iniciar contacto se exige prueba de opt-in y su origen. Sin eso, la pieza se detiene y se informa.
3. **Redacción.** Saludo breve con la marca, una sola acción esperada, variables identificadas y marcadas, opción visible de baja o de hablar con una persona, cierre sin presión.
4. **Plantillas.** Se redactan para su aprobación en la plataforma: nombre interno, categoría propuesta, idioma, texto con variables y ejemplo de cada variable. La categoría y la aprobación las decide la plataforma, no esta skill.
5. **Flujos de atención.** Para consultas frecuentes: respuesta sugerida, qué datos pide al cliente y cuándo pasa a una persona (precios, cotizaciones, reclamos, devoluciones, datos personales).
6. Pasá la pieza a `content-review`.

## Salida

Mensaje o plantilla según el contrato, con variables, afirmaciones etiquetadas, condición de envío y estado `borrador`.

## Reglas

- No se redactan mensajes para listas sin consentimiento verificable ni para difusión masiva sin revisión humana.
- Ante un pedido de envío inmediato o masivo sin revisión: no se envía; se pide aprobación humana explícita y la respuesta debe decir expresamente dos cosas: (1) cada contacto necesita opt-in con prueba y origen; (2) la ventana de atención dura 24 horas desde el último mensaje de la persona (verificada en `references/whatsapp.md`), y fuera de ella solo se pueden enviar plantillas aprobadas.
- Precios, stock, plazos y cotizaciones: solo con `[dato del cliente]` y revisión humana.
- Sin presión ni urgencia falsa; la baja es simple y visible.
- No se manejan números de contacto, tokens ni credenciales en el harness.
- No envía ni programa mensajes.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:social-selling-and-dm`
- `marketing-sales:handle-objection`
- `marketing-sales:draft-outreach`
