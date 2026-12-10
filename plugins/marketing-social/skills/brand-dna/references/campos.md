# Campos que devuelve `brand-dna` y a dónde van

| Señal del script | Va a `brand.json` | Cómo se confirma |
|---|---|---|
| `draft.displayName` (`og:site_name` o título de la página) | `displayName` | Que sea el nombre comercial, no un eslogan |
| `draft.description` (`og:description` o `description`) | `description` | Que el cliente la reconozca; si es genérica, se reescribe con él |
| `draft.locale` (atributo `lang` de la página) | `locale.language` y `locale.region` | Que sea el mercado real; el voseo no se deduce |
| `draft.visual.accentColor` (`theme-color` o el color con color más repetido) | `visual.accentColor` | Mirar el logo: el acento suele ser el color del logo |
| `draft.visual.font` (tipografía más repetida) | `visual.font` | Que esté instalada donde se renderiza |
| `social` / `networks` | `channels[].handle` | Que la cuenta esté activa y sea la oficial |
| `logoCandidates`, `icons`, `ogImage` | (no va al perfil) | Se piden los archivos originales al cliente |
| `headings` | (no va al perfil) | Sirven de pista de propuesta de valor, no de tono |

El tono de voz, el público y los límites no salen de la web.
