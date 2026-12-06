# Guía de campos de `brand.json`

Esquema: `tenants/_schema/brand.schema.json`. Esta guía explica qué poner y qué no.

| Campo | Qué va | Qué no va |
|---|---|---|
| `id` | Identificador corto, estable, sin espacios | Nombres con tildes o mayúsculas |
| `displayName` | Cómo se escribe la marca en público | Razón social si no se usa |
| `status` | `borrador` hasta que el cliente confirme; luego `validado-por-cliente` | — |
| `locale.voseo` | `true` si la marca habla de «vos» | Mezclar vos y tú en una misma marca |
| `market.countries` | Códigos ISO de país donde opera | Países «a futuro» |
| `market.regulatoryNotes` | Áreas a revisar con un profesional (publicidad, datos personales, promociones, reglas de plataforma) | Citas de leyes o artículos sin verificar |
| `voice.tone` | 2–4 adjetivos concretos | «Profesional y cercano y divertido y serio» |
| `voice.dos` / `donts` | Conductas observables en un texto | Valores abstractos |
| `voice.bannedWords` | Palabras que la marca evita | Palabras que solo disgustan a una persona |
| `voice.signaturePhrases` | Frases que el cliente ya usa de verdad | Frases inventadas por la IA |
| `audience.segments` | Quién es, qué necesita, dónde está | Datos demográficos sin fuente |
| `channels[].handle` | Usuario público, o `null` si no existe | Contraseñas o tokens |
| `channels[].cadencePerWeek` | Lo que el cliente puede sostener | Lo que sería ideal |
| `limits.neverMention` | Precios, stock, plazos, temas sensibles | — |
| `limits.requiresHumanReview` | Tipos de pieza o temas que siempre pasan por una persona | — |
| `approval.required` | Siempre `true` | — |

## Preguntas de apoyo

- ¿Qué vendés y a quién, en una frase?
- ¿Cómo suena un buen texto tuyo? ¿Tenés tres que te gusten?
- ¿Qué nunca dirías, aunque vendiera?
- ¿Qué canales ya usás y cuáles te pesan?
- ¿Quién aprueba antes de publicar y cómo se lo contactamos?
- ¿Qué temas te dan miedo (reclamos, promociones, precios)?
