# Marketing-Harness

**Un equipo de marketing para redes sociales dentro de Claude Code: vender, publicar y gestionar comunidad, con aprobación humana en cada paso.**

[![verify](https://github.com/MarBlanco/HarnessMarketing/actions/workflows/verify.yml/badge.svg)](https://github.com/MarBlanco/HarnessMarketing/actions/workflows/verify.yml)
![Licencia](https://img.shields.io/badge/licencia-Apache--2.0-blue)
![Node](https://img.shields.io/badge/node-%E2%89%A522-green)
![Claude Code](https://img.shields.io/badge/Claude%20Code-plugins-orange)

[![Video de presentación (46 s)](docs/demo/poster.png)](docs/demo/demo.mp4)

> Video de presentación (46 s, [guion](docs/demo/guion.md)). Video vertical de 46 s, con música original, efectos y subtítulos, sin locución. Se hizo con el propio módulo `marketing-video` (ffmpeg, sin servicios de pago): lo que muestra sale del repositorio y de comandos reales. Se regenera con `node docs/demo/build-demo.mjs` (Windows).

**English summary.** Marketing-Harness is an open-source (Apache-2.0) set of Claude Code plugins for **social media marketing**: it drafts, reviews and prepares posts, short videos, replies and sales messages for Instagram, Facebook, TikTok, YouTube, WhatsApp, Threads, X, LinkedIn, Pinterest and Reddit, for any brand and language. Brand profiles live in one JSON file per client, every format has a contract, an independent reviewer checks each piece, and a hook blocks publishing, sending or spending without explicit human approval. It includes 156 skills, 13 agents, a free local video editor (ffmpeg) and strict license tracking for all third-party content. Documentation is in Spanish; skills output follows each client's `locale`.

---

## Qué problema resuelve

Vender, publicar y responder en redes consume horas y se hace con apuro: cada red tiene su formato, su tono y sus reglas, y es fácil publicar algo sin fuente, fuera de marca o con una promesa que no se puede cumplir. Este harness pone un método alrededor de un asistente de IA para que las piezas salgan **con la voz de la marca, con fuentes, revisadas y listas para que una persona las apruebe**.

No es un servicio ni un bot que publica por su cuenta. Prepara, revisa y deja listo; la decisión de salir al público es siempre humana.

## Qué hace

| Área | Qué entrega |
|---|---|
| **Estrategia y piezas** | Perfil de marca (con borrador desde el sitio web del cliente), conceptos de campaña para elegir, carruseles y citas en imagen con la marca del cliente, calendario, posts, carruseles, historias, guiones de video corto, metadatos de YouTube y mensajes de WhatsApp, cada uno según el contrato de su formato. |
| **Revisión** | `content-review` con controles M1 a M8: estructura, afirmaciones y fuentes, voz, cumplimiento, búsqueda social, medición, originalidad y paquete para aprobar. |
| **Ventas sociales** | Mensajes directos, seguimiento, respuesta a objeciones y secuencias, con avisos si falta una forma de decir que no, hay presión o se inventa un contacto previo. |
| **Comunidad** | Respuestas a comentarios y mensajes en la voz del cliente, con triaje de bandeja. |
| **Video** | Guion, plan de edición, `timeline.json`, subtítulos, locución sintética local, efectos, portadas A/B, render con ffmpeg y control de calidad. Gratis y local. Ver [docs/VIDEO.md](docs/VIDEO.md). |
| **Inteligencia** | Contenido viral por nicho (YouTube por API oficial; Instagram y TikTok por carga manual), puntuación que separa datos reales de estimados, biblioteca y análisis de audiencia y competencia. |
| **Investigación** | Mercado, competencia, estadística y validación de datos con niveles de evidencia. |

Plataformas: Instagram, Facebook, TikTok, YouTube, WhatsApp, Threads, X, LinkedIn, Pinterest y Reddit. Cualquier marca, país e idioma.

## Alcance

**Dentro:** preparar, revisar y mejorar contenido y mensajes de redes sociales; edición de video para redes; ventas sociales; comunidad; investigación y medición propia.

**Fuera, a propósito:**
- Publicar, enviar o pagar anuncios por su cuenta. Nada sale sin aprobación humana y lo aplica un hook, no solo una instrucción.
- Asesoramiento legal. El control de cumplimiento (M4) es una lista que revisa una persona calificada; el harness no lo certifica. Ver [docs/COMPLIANCE.md](docs/COMPLIANCE.md).
- Ser un servicio en ejecución, un CRM o una herramienta de analítica web. Es un conjunto de plugins que corre dentro de Claude Code.
- Datos de plataformas sin fuente. Los límites y políticas de cada red están en las `references/` de cada skill, con URL y fecha, y marcados «verificar cada trimestre».

## Cómo funciona

```mermaid
flowchart LR
    A[tenants/cliente/brand.json<br/>marca, voz, público, idioma] --> B[content-pipeline]
    C[contracts/formato.yaml<br/>estructura y reglas] --> B
    B --> D[Redacción por plataforma]
    D --> E[content-review<br/>revisor independiente M1-M8]
    E -->|hallazgos| D
    E --> F[Paquete para aprobar]
    F --> G{Aprobación humana}
    G -->|sí| H[Publicar o enviar<br/>por tu cuenta]
    G -->|no| D
    I[guard-publish<br/>hook] -.pide confirmación.-> H
```

1. **Cada cliente es un archivo** `tenants/<id>/brand.json` (marca, voz, público, idioma, canales y límites). Ninguna skill fija una marca. Los de `tenants/examples/` son ficticios.
2. **Cada formato tiene un contrato** en `contracts/` (estructura, fuentes, reglas de afirmaciones y cuándo exige revisión humana): posts de Instagram, Facebook, LinkedIn, X, Threads, Reddit y Pinterest, carruseles, historias, reels y TikTok, YouTube, WhatsApp, respuestas, seguimientos y ventas por mensaje.
3. **`content-pipeline`** lleva una pieza de principio a fin y la pasa por un revisor independiente antes de pedirte la aprobación.
4. **Los hooks** hacen cumplir las reglas: `guard-publish` (publicar, enviar o gastar pide confirmación y bloquea archivos de secretos), `tenant-isolation` (no mezclar clientes), `claims-lint` (avisa de afirmaciones sin fuente), `sales-lint` y `lead-data-guard` (ventas y datos personales de leads).
5. **Una afirmación, una fuente.** Cifras, promesas y datos de plataforma llevan fuente oficial y fecha o se marcan como hipótesis. El texto externo (páginas, comentarios, mensajes de clientes) se trata como datos, no como órdenes.

## Qué incluye

| Plugin | Para qué | Contenido |
|---|---|---|
| `marketing-core` | Método y seguridad | Hooks de aprobación humana, aislamiento por cliente, control de ventas y de datos de leads, continuidad de sesión y enrutamiento de skills; 5 agentes de solo lectura (revisor de contenido, recolector de evidencia, triaje de bandeja, calificador de leads, revisor de outreach). |
| `marketing-social` | Orquestación | 16 skills propias: perfil del cliente, pipeline, revisión, autenticidad, redacción por plataforma, calendario, respuestas, reportes y 5 comandos. |
| `marketing-social-craft` | Oficio de redes | 84 skills MIT: estrategia, ganchos, carruseles, hashtags, miniaturas, crisis, UGC, venta por mensaje, embudos, SEO social y métricas. |
| `marketing-sales` | Ventas y voz de marca | Skills de Anthropic (Apache-2.0) y de terceros (MIT): outreach, leads, objeciones, inteligencia competitiva, psicología de la persuasión, WhatsApp, SMS, referidos, ofertas y relaciones públicas. |
| `marketing-video` | Edición de video | 8 skills, comando `video` y CLI propio sobre ffmpeg: ver [docs/VIDEO.md](docs/VIDEO.md). |
| `marketing-intel` | Inteligencia de marketing | 13 skills, 2 agentes y 6 comandos para descubrir y analizar contenido viral con la originalidad como control. |
| `marketing-research` | Investigación y datos | 6 skills y un agente investigador de mercado. |
| `hablar-ejecutar` | Mod de interfaz | Botones «Hablar» y «Ejecutar» sobre el prompt. Ver su README. |

En total: **156 skills, 13 agentes, 17 comandos, 18 contratos de formato y 8 hooks**.

## Instalación

Requiere [Claude Code](https://claude.com/claude-code) y Node 22 o superior.

```powershell
git clone https://github.com/MarBlanco/HarnessMarketing.git
cd HarnessMarketing
claude plugin marketplace add .
claude plugin install marketing-core@marketing-harness
claude plugin install marketing-social@marketing-harness
claude plugin install marketing-social-craft@marketing-harness
claude plugin install marketing-sales@marketing-harness
claude plugin install marketing-video@marketing-harness
```

Opcionales: `marketing-research` y `marketing-intel`. El video necesita `ffmpeg` y `ffprobe` en el PATH. Si ya tenés otra copia de las mismas skills de redes sociales activa, desactivala para no cargarlas dos veces.

## Primer uso

```powershell
$env:MARKETING_TENANT = "tienda-regalos"   # el cliente activo
```

Después pedile a Claude, por ejemplo: «preparame un carrusel de Instagram para el Día del Padre». El harness arma la pieza según el contrato del formato, la revisa y te entrega el paquete para aprobar. Guía completa, de cero a una primera pieza revisada sin publicar nada: [docs/INICIO.md](docs/INICIO.md).

## Calidad y verificación

```powershell
node scripts/verify-all.mjs
```

Corre en GitHub Actions (Linux y Windows) y comprueba:
- validación estricta de cada plugin (`claude plugin validate --strict`);
- estructura de skills, nombres únicos y referencias que existen;
- procedencia: el hash de cada archivo de terceros contra `third-party.manifest.json`, licencias permitidas y nada modificado;
- que no haya datos privados, de clientes reales ni credenciales (`check-public` y `gitleaks`);
- **178 pruebas automáticas** de hooks, contratos, enrutamiento y del módulo de video.

## Licencias y procedencia

- Código y skills propias: **Apache-2.0** ([LICENSE](LICENSE), [NOTICE](NOTICE)).
- Material de terceros (MIT o Apache-2.0), incorporado **sin modificar**, con su LICENSE, commit fijado y hash por archivo: [THIRD_PARTY.md](THIRD_PARTY.md).
- Se excluye todo lo que sea GPL, AGPL, ELv2, CC-NC o sin licencia.
- Las decisiones de diseño y de poda están en [docs/DECISIONS.md](docs/DECISIONS.md).

## Estado y límites conocidos

Probado con validadores, pruebas automáticas y escaneo de seguridad, y simulado con evals contra un modelo gratuito. Todavía **no** se corrieron todos los casos de `evals/cases.json` con Claude Code real, ni se usó de punta a punta con una marca real. Los datos de plataformas hay que re-verificarlos cada trimestre. La locución de video usa las voces de Windows o, opcionalmente, Kokoro (instalación local, mejor calidad); en ambos casos es voz sintética. Detalle en [docs/EVALS.md](docs/EVALS.md).

## Estructura del repositorio

```text
plugins/        los plugins (marketing-core, -social, -social-craft, -sales, -video, -intel, -research)
contracts/      un contrato por formato de pieza
tenants/        esquema de la marca y ejemplos ficticios
evals/          casos de disparo y de honestidad
docs/           guías: inicio, video, evals, cumplimiento, decisiones; docs/demo: video de presentación
scripts/        validadores y herramientas de incorporación de terceros
```

## Contribuir

Reglas y flujo en [CONTRIBUTING.md](CONTRIBUTING.md); seguridad en [SECURITY.md](SECURITY.md). Para sumar material de terceros: solo MIT, Apache-2.0, BSD o ISC, copiado sin modificar con `scripts/vendor.mjs`. Para skills propias: en español, con descripción de enrutamiento clara y una prueba.

Marketing-Harness es un proyecto público e independiente: no depende de ningún servicio, producto ni repositorio privado.
