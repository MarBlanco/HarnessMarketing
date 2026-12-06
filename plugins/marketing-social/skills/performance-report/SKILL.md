---
name: performance-report
description: Armar el reporte de resultados de contenido de un cliente por plataforma y por pieza - qué se midió, de qué fuente, en qué fecha y contra qué objetivo de la estrategia - con lectura honesta de qué funcionó, qué no y qué probar después. Usar al llegar la fecha de evaluación de una pieza o período, o cuando el cliente pide resultados. Trabaja solo con datos que el cliente aporta o exporta de los paneles; no estima métricas, no inventa benchmarks y no publica ni modifica nada.
---

# Performance report

Un reporte útil dice qué pasó, qué no se sabe y qué conviene hacer. No decora números.

## Antes de empezar

1. `tenants/<cliente>/estrategia.md` (objetivos y KPIs con valor de partida y fecha de evaluación) y `tenants/<cliente>/calendario.md` (piezas publicadas).
2. Los datos: exportaciones o capturas de los paneles de cada plataforma, o cifras que el cliente pasa. Cada dato con plataforma, métrica, período y fecha de extracción. Sin datos no hay reporte.
3. Definiciones de métricas: [references/metrics.md](references/metrics.md).

## Proceso

1. **Inventario de datos.** Qué se recibió y qué falta. Una métrica que no está disponible se declara «no disponible».
2. **Por KPI.** Valor de partida, valor actual, diferencia, fuente y fecha. Si el período es corto o hay pocos datos, se dice que no alcanza para concluir.
3. **Por pieza.** Resultado frente a la señal de éxito esperada del pilar. Se distingue señal de contenido (alcance, guardados, reproducciones) de resultado de negocio (consultas, ventas).
4. **Lectura.** Qué parece haber funcionado y qué no, separando observación de hipótesis. Una correlación no se presenta como causa.
5. **Siguientes pasos.** Hasta tres pruebas concretas, cada una con hipótesis, qué se cambia y cómo se evaluará. No se repite lo que ya falló sin cambio.
6. **Actualizá el calendario:** las piezas medidas pasan a `medida`.

## Salida

`tenants/<cliente>/reportes/AAAA-MM.md` con: resumen en cinco líneas, tabla por KPI, tabla por pieza, lectura, pruebas propuestas y datos faltantes.

## Reglas

- Cada número lleva `[fuente: panel de <plataforma>, período, extraído AAAA-MM-DD]` o `[dato del cliente]`.
- Nada de benchmarks del sector sin fuente verificable; nada de proyecciones presentadas como hechos.
- No se mezclan métricas de plataformas distintas como si fueran equivalentes.
- El reporte no recomienda gastar presupuesto: lo propone como decisión del cliente.
- Si un dato parece raro, se señala y se pide confirmación; no se corrige.

## Skills de oficio

Esta skill pone el perfil del cliente, el contrato y los gates. Para el oficio, apoyate en estas skills incorporadas (se invocan con la herramienta Skill; no reemplazan el contrato ni la aprobación humana):

- `marketing-sales:performance-report` (estructura general de reporte: ganancias, fallas y recomendaciones priorizadas; la oficial de Anthropic)
- `marketing-social-craft:analytics-and-reporting`
- `content-autopsy` y `performance-feedback` (de esta misma capa) para entender una pieza y devolver lo aprendido al plan
- `marketing-social-craft:experimentation-and-ab-testing`
- `marketing-research:statistical-analysis`
- `marketing-research:validate-data`
