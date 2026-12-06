---
name: content-library
description: Llevar la biblioteca de contenido de referencia - qué videos hay, de dónde vienen, con qué métricas y fecha, qué análisis tienen, sus etiquetas y estado por cliente - y mantenerla al día respetando la caducidad de los datos de cada fuente. Usar para consultar, etiquetar, cambiar el estado o limpiar la biblioteca, o para ver cómo cambiaron las métricas de un video entre extracciones. Guarda enlaces, métricas y análisis propios; nunca los videos.
---

# Content library

La biblioteca es lo que el equipo puede reutilizar sin volver a buscar. Tiene dos capas, y no se mezclan.

## Estructura

| Capa | Dónde | Qué guarda |
|---|---|---|
| Catálogo público compartido | `.marketing/intel/catalog/` | `items.jsonl` (un video por línea), `snapshots.jsonl` (una fila por extracción), `baselines.json` (línea base por canal). |
| Estado por cliente | `tenants/<cliente>/intel/` | `library.json` (etiquetas y estado), `analyses/`, `opportunities/`, `profile.json`. |

Ninguna de las dos se versiona (están en `.gitignore`). Un cliente no lee ni escribe en la carpeta de otro.

## Estados

`nuevo` → `analizado` → `usado` o `descartado`. Cambialo con `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs state <cliente> <videoId> --status analizado --tags navidad,regalos --root .`.

## Caducidad y retención

- Cada registro tiene `retention.expiresAt`. Para YouTube es como máximo 30 días desde la extracción (según el resumen de su política; confirmar en la página completa).
- `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs purge --root .` borra lo vencido, con su historial. Lo cargado a mano no caduca, pero conserva su fecha de observación.
- Lo que sobrevive a la purga son los análisis y las oportunidades propios, que referencian el identificador del video.

## Historial de métricas

`snapshots.jsonl` permite comparar un video entre extracciones. Está sujeto a la misma caducidad. Si se necesita conservar una evolución, se guarda como análisis propio con su fecha, no como copia de las métricas de la plataforma.

## Reglas

- Se guarda: identificador, enlace, métricas con su rótulo y fecha, análisis propio. No se guarda: el archivo del video ni el texto completo de terceros.
- Al listar, mostrá siempre la fecha de extracción y si el dato está por vencer.
- Si se pide borrar un video o los datos de una fuente, se hace sin demora.

## Skills de oficio

- `marketing-core:memory-policy`
