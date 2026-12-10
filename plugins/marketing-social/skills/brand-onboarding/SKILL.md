---
name: brand-onboarding
description: Crear o actualizar el perfil de marca de un cliente (tenants/<id>/brand.json) mediante una entrevista corta - marca, voz, público, mercado, idioma y voseo, canales activos, límites y quién aprueba. Usar al empezar con un cliente nuevo, cuando falta o está en borrador el brand.json, cuando cambia la marca o el tono, o cuando otra skill pide el perfil y no existe. No escribe piezas de contenido (eso lo hacen post-writer, short-video-script y demás) ni define la estrategia (content-strategy).
---

# Brand onboarding

Toda skill de este plugin se apoya en el perfil de marca del cliente. Sin perfil validado no se escriben piezas.

## Antes de empezar

- Leé el esquema `tenants/_schema/brand.schema.json` y la guía de campos en [references/brand-fields.md](references/brand-fields.md).
- Si ya existe `tenants/<id>/brand.json`, mostralo y preguntá solo por lo que cambia. No lo rehagas.

## Proceso

Si el cliente tiene sitio web público, corré antes `brand-dna`: deja un borrador con colores, tipografías, descripción y redes, con la fuente de cada dato. Aquí se confirma con el cliente y se completa lo que la web no dice (voz, público, límites).

1. **Identidad.** Nombre, `id` (minúsculas, números y guiones), qué ofrece, a quién.
2. **Mercado e idioma.** País(es), moneda, idioma y si usa voseo (campo `locale`). Anotá en `regulatoryNotes` solo áreas a revisar con un profesional; no afirmes qué dice la ley.
3. **Voz.** Tono en 2–4 adjetivos, 3 cosas que sí hace, 3 que nunca hace, palabras prohibidas y frases propias. Pedí 3–5 piezas reales del cliente como muestra; si no hay, dejá `signaturePhrases` vacío y no inventes.
4. **Público.** Uno a tres segmentos: quién es y en qué canales está. Solo lo que el cliente sabe; lo demás queda como hipótesis y se marca así en `description`.
5. **Canales.** Para cada plataforma que el cliente use (instagram, facebook, tiktok, youtube, whatsapp y, si aplica, threads, x, linkedin, pinterest, reddit): activa o no, usuario si existe (`null` si no), objetivo y frecuencia semanal realista.
6. **Límites.** Qué no se menciona nunca (precios, stock, plazos, temas sensibles) y qué siempre pasa por una persona (promociones, reclamos, cotizaciones).
7. **Aprobación.** `approval.required` siempre es `true`. Anotá quién aprueba y el contacto de escalamiento.

## Salida

- `tenants/<id>/brand.json` válido contra el esquema, con `status: "borrador"`.
- Pasá a `"validado-por-cliente"` solo cuando el cliente confirme el perfil por escrito.
- Validá el archivo con el script `check-consistency` del repositorio (carpeta raíz `scripts`). Si falla, corregí el perfil; no relajes el esquema.
- Resumen de 5 líneas para que el cliente lo confirme, con los supuestos marcados.

## Reglas

- Nada inventado: si el cliente no sabe algo, queda vacío o como hipótesis.
- No guardes credenciales, tokens ni contraseñas de redes en ningún archivo del harness.
- Los datos de ejemplo (`tenants/examples/`) llevan `"example": true` y no se usan como si fueran de un cliente real.
- Los perfiles reales de clientes no se suben a repositorios públicos.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-social-craft:brand-profile`
- `marketing-social-craft:voice-builder`
- `marketing-sales:discover-brand`
