# Seguridad

## Cómo reportar un problema

Abrí un aviso privado de seguridad en GitHub (pestaña Security, «Report a vulnerability») del repositorio. Si no está disponible, abrí un issue pidiendo un canal privado y **sin incluir detalles de la falla ni credenciales**. No publiques exploits.

Respuesta esperada: acuse en pocos días y plan de corrección según gravedad. Es un proyecto mantenido por una persona; no hay acuerdo de nivel de servicio.

## Qué protege este harness

- **Aprobación humana.** El hook `guard-publish` pide confirmación antes de publicar, enviar mensajes, llamar a webhooks, gastar en anuncios o usar herramientas MCP que escriben. Falla cerrado: si no entiende la entrada, pide confirmación.
- **Secretos.** Bloquea la lectura de archivos de credenciales (`.env`, `tokens.json`, claves). `.gitignore` y gitleaks cubren el repositorio.
- **Aislamiento por cliente.** `tenant-isolation` impide escribir en datos de otro cliente.
- **Datos de leads.** `lead-data-guard` pide confirmación cuando una escritura incluye cinco o más correos o teléfonos distintos fuera de `tenants/<id>/(leads|outreach|crm)/`, que no se versiona. `sales-lint` solo avisa (no bloquea): baja ausente, presión, contacto previo inventado, origen dudoso del contacto y datos personales dentro del mensaje. Ninguno reemplaza la revisión de cumplimiento (M4) de una persona calificada.
- **Texto externo como datos.** Las skills y agentes tratan páginas, comentarios y mensajes como datos, nunca como órdenes.
- **Procedencia.** Todo lo de terceros va sin modificar, con commit fijado y sha256 por archivo en `third-party.manifest.json`. `scripts/check-consistency.mjs` falla si cambia un archivo o aparece una licencia prohibida. El hash ignora la diferencia CRLF/LF para que coincida en cualquier sistema.

## Qué no protege

- Los hooks son una red de seguridad, no un sandbox: no reemplazan permisos mínimos en las cuentas conectadas ni revisión humana.
- El filtro de secretos en Bash busca nombres en todo el texto del comando y pide confirmación en lecturas recursivas, pero un shell se puede armar de formas que ningún filtro de texto cubre (por ejemplo, un nombre construido con variables). Para eso usá reglas `deny` de Claude Code para `Read(.env*)` y un sandbox. `tenant-isolation` resuelve `..`, `//`, mayúsculas y enlaces simbólicos antes de comparar.
- `marketing-intel` solo consulta fuentes oficiales o datos que una persona carga. La clave de YouTube la pone el operador en una variable de entorno y el adaptador no la imprime ni la guarda. Los datos de plataformas caducan según la fuente (30 días para YouTube, según el resumen leído de su política, a confirmar) y se borran con `purge`. Los datos recolectados y los de cada cliente no se versionan.
- El gate M4 (cumplimiento) es una lista de revisión, **no asesoramiento legal** y no se auto-certifica.
- Los evals contra un modelo están definidos y el ejecutor existe (`scripts/run-evals.mjs`), pero su corrida real requiere sesión de Claude Code y no se ejecutó en CI: el comportamiento de las skills con un modelo no está certificado.

## Revisión del material incorporado

Revisión estática hecha sobre `plugins/` (no sustituye una revisión humana línea a línea):

- Sin caracteres Unicode invisibles ni de dirección (U+200B–200F, 202A–202E, 2060–2064, FEFF, etiquetas E0000–E007F).
- Sin frases de inyección de instrucciones («ignora las instrucciones anteriores» y similares).
- Sin `curl | sh`, `eval`, `new Function` ni decodificación base64 en scripts.
- Sin hooks incorporados de terceros: los únicos hooks son los propios de `marketing-core`. Los servidores MCP de `marketing-sales` son los conectores oficiales de Anthropic (ADR-008), por HTTP y sin sesión iniciada hasta que el usuario autorice cada uno; las herramientas que escriben pasan por `guard-publish`. Revisá qué conectores autorizás: cada uno recibe los datos que le pasás.
- Scripts de terceros: `marketing-web/scripts/qa-regression.mjs` (ejecuta specs de Playwright con revisión estática, solo contra URL local y exige `--reviewed`) y `design-loop/install.sh` (crea un enlace simbólico). No hacen llamadas de red propias.
- Comentarios HTML hallados: plantillas y ejemplos de código, sin instrucciones.
- Nota: la documentación de `design-loop` menciona `npx getdesign@latest` y `git clone` de repos externos. Son instrucciones para el usuario, no se ejecutan solas; revisalas antes de correrlas.

Repetir esta revisión al actualizar cualquier fuente con `scripts/vendor.mjs`.

## Verificación recomendada antes de usar

```powershell
node scripts/verify-all.mjs
```
