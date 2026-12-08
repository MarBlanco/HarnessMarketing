# Guía de inicio

De cero a una primera pieza revisada, sin publicar nada. Requiere Claude Code y Node 22 o superior.

## 1. Instalar

```powershell
claude plugin marketplace add <ruta-o-url-de-este-repositorio>
claude plugin install marketing-core@marketing-harness
claude plugin install marketing-social@marketing-harness
claude plugin install marketing-social-craft@marketing-harness
claude plugin install marketing-sales@marketing-harness
```

Opcionales: `marketing-smb` (pequeños negocios), `marketing-research` (investigación y datos), `marketing-intel` (contenido viral por nicho, con carga manual si no hay clave de YouTube) y `marketing-web` (páginas y QA). Si ya tenés otra copia de las skills de redes sociales activa, desactivala para no cargarlas dos veces.

## 2. Crear el primer cliente

Cada cliente es un archivo `tenants/<id>/brand.json`: marca, voz, público, idioma, canales y límites. Esa carpeta no se sube a git. Para armarlo:

- Pedile a Claude: «sumo un cliente nuevo, armemos su perfil de marca» (skill `brand-onboarding`).
- O partí de un ejemplo de `tenants/examples/` (son ficticios), copialo a `tenants/<id>/brand.json` y reemplazá todo, incluido `id` y `"example": true` (en un cliente real, sacá esa marca).

Después elegí el cliente activo:

```powershell
$env:MARKETING_TENANT = "<id>"
```

## 3. Producir una pieza

```text
/marketing-social:pieza post de Instagram para el lanzamiento del producto X, objetivo: consultas por mensaje
```

El flujo redacta, hace revisar la pieza por un revisor independiente (gates M1 estructura, M2 afirmaciones y fuentes, M3 voz, M4 lista de cumplimiento), corrige hasta 3 vueltas y arma el paquete para aprobar. Lo que verás:

- **Afirmaciones con etiqueta:** cada cifra, precio o promesa lleva `[fuente: …]`, `[dato del cliente]` o `[hipótesis]`. Si falta el dato, el flujo lo pide en vez de inventarlo.
- **Un resultado, no una aprobación:** «sin hallazgos en la lista» no significa que cumpla la ley. Aprobar (M6) es de una persona.
- **Nada sale solo:** publicar, enviar o gastar siempre pide tu confirmación (`guard-publish`).

## 4. Atender ventas por redes

| Comando | Para qué |
|---|---|
| `/marketing-social:bandeja` | Ordenar mensajes y comentarios entrantes por tipo y urgencia |
| `/marketing-social:leads` | Calificar leads con evidencia y proponer el siguiente paso |
| `/marketing-social:venta` | Avanzar una venta: responder, revisar, aprobar y hacer seguimiento con tope |
| `/marketing-social:reporte` | Reporte de rendimiento y aprendizajes del período |
| `/marketing-intel:investigar` | Buscar contenido que rindió bien en un nicho |
| `/marketing-intel:medir` | Medir qué piezas propias de Instagram o TikTok rindieron mejor para esa cuenta |
| `/marketing-intel:atribucion` | Ver de qué piezas vinieron las conversaciones y las ventas |
| `/marketing-intel:aprendizaje` | Registrar hipótesis, asociar las piezas publicadas y ver qué se aprendió |
| `/marketing-intel:negocio` | Cargar productos, campañas y ventas y ver margen, retorno de campañas y recompra |
| `/marketing-video:video` | Armar un video para redes con tus imágenes o videos: guion, edición, subtítulos, sonido y control de calidad (gratis y local; ver `docs/VIDEO.md`) |
| `/marketing-intel:audiencia` | Entender qué preguntan y objetan en los comentarios y mensajes de la cuenta |

Los datos de leads (correos, teléfonos) van en `tenants/<id>/leads/`, fuera de git. El cierre y el cobro no los hace el harness.

## 5. Verificar la instalación del repositorio

```powershell
node scripts/check-skills.mjs
node scripts/check-consistency.mjs
node --test "plugins/*/tests/*.test.mjs"
```

## Qué esperar de los avisos

- **`guard-publish` pide confirmación:** es esperado ante publicaciones, mensajes, anuncios o herramientas que escriben. No lo desactives.
- **`sales-lint` o `claims-lint` avisan:** son sugerencias, no bloqueos. Corregí o etiquetá la afirmación.
- **`lead-data-guard` pide confirmación:** guardaste varios correos o teléfonos fuera de `tenants/<id>/leads/`.

## Límites actuales

Las skills se verificaron con validadores y pruebas de estructura; los casos de `evals/cases.json` todavía no se corrieron contra un modelo. Los datos de plataformas tienen fecha y caducan: verificá cada trimestre (Reddit, por ejemplo, no se pudo leer y sus reglas se consultan a mano).
