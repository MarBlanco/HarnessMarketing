# Marketing-Harness

Harness de Claude Code, de código abierto (Apache-2.0), exclusivo de redes sociales: **vender, publicar y gestionar comunidad** en Instagram, Facebook, TikTok, YouTube, WhatsApp, Threads, X, LinkedIn, Pinterest y Reddit. Reúne skills, agentes y hooks propios y de terceros con licencia permisiva, todo con procedencia verificable.

> **Aviso:** el harness prepara, revisa y deja listas las piezas. No publica ni envía nada sin aprobación humana y **no es asesoramiento legal** (ver [docs/COMPLIANCE.md](docs/COMPLIANCE.md)).

## Qué trae

| Plugin | Para qué | Contenido |
|---|---|---|
| `marketing-core` | Método y seguridad | Hooks de aprobación humana, aislamiento por cliente, control de ventas sociales y de datos de leads, continuidad de sesión y sugerencia de skills; agentes de solo lectura (revisión de contenido, `outreach-reviewer`, `lead-qualifier`, `inbox-triager`); método de planificación |
| `marketing-social` | Orquestación | Perfil del cliente, contratos por formato, gates M1–M8, `content-pipeline`, `content-review`, `authenticity-review`, redacción por plataforma, calendario, respuestas y reportes, autopsia de piezas, ciclo de aprendizaje, programación en Postiz con aprobación y `social-sales-flow` (venta por redes de punta a punta). Comandos: `/marketing-social:pieza`, `bandeja`, `leads`, `venta`, `reporte` |
| `marketing-social-craft` | Oficio de redes | 106 skills MIT: estrategia, ganchos, carruseles, hashtags, miniaturas, crisis, UGC, venta por mensaje directo, embudos, SEO social, métricas |
| `marketing-sales` | Ventas, CRM y soporte | Todo lo útil de las skills oficiales de Anthropic para ventas, marketing y atención al cliente (outreach, leads, pipeline, CRM, objeciones, campañas, reporte de rendimiento, tickets), voz de marca, revisión de patrones oscuros, precios y evidencia. Conectores oficiales en `.mcp.json` |
| `marketing-smb` | Pequeños negocios | Skills oficiales de Anthropic Small Business para contenido social, anuncios, captación de leads, reactivación, reputación y reportes |
| `marketing-research` | Investigación y datos | Mercado, competencia, estadística, validación, análisis exploratorio, gráficos y tableros |
| `marketing-intel` | Inteligencia de marketing | Busca contenido viral por nicho (YouTube por API oficial; Instagram y TikTok por carga manual), lo puntúa separando datos reales de estimados, lo analiza, lleva una biblioteca por cliente, radar de competidores y de tendencias, genera oportunidades originales con gate M8, mide las piezas propias de Instagram y TikTok frente a la propia cuenta (`own-performance`) atribuye conversaciones y ventas a cada pieza (`sales-attribution`) desarma videos propios en gancho, cortes y llamado a la acción (`av-breakdown`) y resume qué preguntan, objetan y necesitan los comentarios y mensajes de la cuenta (`audience-insights`) lleva el ciclo de hipótesis, medición y reglas aprobadas por una persona (`learning-loop`) y cruza productos, campañas y ventas del cliente para ver margen y retorno sin datos personales (`business-intel`). Ver `docs/FASE-C-INTELIGENCIA.md` |
| `marketing-video` | Edición de video | Con imágenes o videos tuyos arma guion, plan, `timeline.json` neutro, subtítulos con palabra resaltada, efectos de sonido sintetizados, render con ffmpeg y control de calidad, con aprobación humana. Todo gratis y local; no genera video con IA. Ver `docs/VIDEO.md`. |
| `hablar-ejecutar` | Mod de interfaz | Botones «Hablar» y «Ejecutar» sobre el prompt: anteponen una línea al texto y lo envían, sin modificarlo. Ver su README |
| `marketing-web` | Páginas y creatividades | Diseño, SEO, QA con navegador |

## Cómo funciona

1. Cada cliente es un archivo `tenants/<id>/brand.json` (marca, voz, público, idioma, canales, límites). Ninguna skill fija una marca. Los ejemplos de `tenants/examples/` son ficticios.
2. Cada formato tiene un contrato en `contracts/` (estructura, fuentes, reglas de afirmaciones, cuándo requiere revisión humana): 17 formatos de Instagram, Facebook, TikTok, YouTube, WhatsApp, Threads, X, LinkedIn, Pinterest y Reddit, más seguimiento, oferta y respuesta a objeciones. Los contratos definen estructura, no límites numéricos: esos solo se usan si están verificados en una referencia oficial con fecha.
3. `content-pipeline` lleva una pieza de principio a fin: redacta, la revisa un revisor independiente (M1 estructura, M2 afirmaciones y fuentes, M3 voz, M4 lista de cumplimiento, M5 búsqueda social y M7 medición cuando el contrato los pide), corrige en hasta 3 vueltas y arma el paquete para aprobar (M6).
4. El hook `guard-publish` pide confirmación antes de publicar, enviar o gastar, y bloquea archivos de secretos.
5. En ventas, `sales-lint` avisa de mensajes sin forma de decir que no, con presión o con contacto previo inventado, y `lead-data-guard` pide confirmación al guardar correos o teléfonos de varias personas fuera de `tenants/<id>/leads/`. Los agentes `inbox-triager` (clasifica lo que entra), `lead-qualifier` (prioriza con evidencia) y `outreach-reviewer` (revisa lo que sale) no escriben ni envían.

## Instalar

Requiere Claude Code y Node 22 o superior.

```powershell
claude plugin marketplace add <ruta-o-url-de-este-repositorio>
claude plugin install marketing-core@marketing-harness
claude plugin install marketing-social@marketing-harness
claude plugin install marketing-social-craft@marketing-harness
claude plugin install marketing-sales@marketing-harness
```

Opcionales: `marketing-smb`, `marketing-research`, `marketing-intel` y `marketing-web`. Primeros pasos, con un cliente y una pieza de punta a punta: [docs/INICIO.md](docs/INICIO.md).

Si ya tenés instalada otra copia de las mismas skills de redes sociales, desactivala para no cargarlas dos veces.

Elegí el cliente activo con la variable `MARKETING_TENANT=<id>`.

## Verificar

```powershell
node scripts/verify-all.mjs
```

La misma verificación corre en GitHub Actions (`.github/workflows/verify.yml`, Linux y Windows). Corre `check-skills`, `check-consistency`, `check-public` (nada privado, de clientes reales ni credenciales), las pruebas, `claude plugin validate --strict` por plugin y gitleaks; las herramientas que falten se omiten y el resultado lo dice. CI suma una búsqueda de secretos con gitleaks.

`check-consistency` comprueba el hash de cada archivo de terceros contra `third-party.manifest.json`, que las licencias sean permitidas y que no se haya modificado nada incorporado.

## Estado

Probado con validadores, pruebas de hooks y de estructura (en CI, Linux y Windows) y revisado por escaneo de seguridad. **No** se corrieron todavía los casos de `evals/cases.json` contra un modelo, y las 225 skills no tuvieron lectura humana completa. Los umbrales de puntuación y de seguimiento son hipótesis sin calibrar. Para qué sirve cada garantía y qué no cubre: [SECURITY.md](SECURITY.md) y [docs/COMPLIANCE.md](docs/COMPLIANCE.md).

## Licencias y procedencia

- Código y skills propias: Apache-2.0 (ver [LICENSE](LICENSE) y [NOTICE](NOTICE)).
- Material de terceros (MIT o Apache-2.0), incorporado sin modificar y con commit fijado: [THIRD_PARTY.md](THIRD_PARTY.md).
- Se excluye todo lo que sea GPL, AGPL, ELv2, CC-NC o sin licencia. Decisiones: [docs/DECISIONS.md](docs/DECISIONS.md).

## Datos de plataformas

Límites, formatos y políticas de cada red están en las `references/` de cada skill, con URL, fecha de lectura y la etiqueta «verificar cada trimestre». Lo que no se pudo leer está marcado como tal. Meta puede tener huecos: verificá contra la documentación oficial antes de depender de un valor.

## Contribuir

Para sumar material de terceros: solo MIT, Apache-2.0, BSD o ISC; copiarlo sin modificar con `scripts/vendor.mjs`, registrar su commit y su licencia, y correr `node scripts/verify-all.mjs`. Para skills propias: en español, con descripción de enrutamiento, referencias y casos en `evals/cases.json`. Nada de datos de clientes reales ni credenciales.

## Independencia y comunidad

Marketing-Harness es un proyecto público e independiente: no depende de ningún servicio, producto ni repositorio privado, y no incluye planes de servicio ni de monetización. Cualquiera puede consultarlo, descargarlo y usarlo bajo Apache-2.0. Guías: [CONTRIBUTING.md](CONTRIBUTING.md), [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md), [SECURITY.md](SECURITY.md) y [docs/MAINTENANCE.md](docs/MAINTENANCE.md).
