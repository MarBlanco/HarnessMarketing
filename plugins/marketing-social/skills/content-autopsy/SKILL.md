---
name: content-autopsy
description: Hacer la autopsia de una pieza publicada que rindió muy bien o muy mal - separar qué se sabe de qué se supone sobre por qué, pieza por pieza (gancho, formato, horario, público, oferta, llamado a la acción) - y dejar hasta tres pruebas concretas. Usar cuando una pieza se destaca o decepciona y el cliente o el equipo quiere entender por qué. Trabaja con datos que se aportan o exportan de los paneles; no estima métricas, no inventa causas y no publica nada.
---

# Content autopsy

Una autopsia explica un resultado. No lo justifica ni lo adorna. La mayoría de las veces la causa exacta no se puede saber con una sola pieza: la autopsia dice qué es observación, qué es hipótesis y qué prueba la resolvería.

## Antes de empezar

1. La pieza tal como se publicó (texto, formato, fecha y hora, plataforma) y su contrato `contracts/<formato>.yaml`.
2. Los datos del panel: alcance, reproducciones, retención, guardados, compartidos, comentarios, clics, consultas o ventas, cada uno con período y fecha de extracción. Sin datos no hay autopsia.
3. `tenants/<cliente>/estrategia.md` (objetivo y señal de éxito del pilar) y el resto de las piezas del período, para comparar contra algo.

## Proceso

1. **Resultado frente a la expectativa.** Qué se esperaba (señal de éxito del pilar) y qué pasó. Si no había expectativa escrita, se dice.
2. **Línea de base.** Comparación con piezas parecidas del mismo cliente y plataforma. Una pieza sola no es una tendencia. Con menos de unas cinco comparables, se declara que no alcanza para concluir.
3. **Desarme por capa.** Para cada capa: qué se observa en los datos, qué se supone y con qué evidencia.
   - Gancho y primeros segundos (retención inicial frente a final).
   - Formato y duración.
   - Tema, ángulo y oferta.
   - Horario y día (solo si hay piezas comparables en otros horarios).
   - Público alcanzado (de dónde llegó el alcance).
   - Llamado a la acción y fricción para responder.
   - Factores externos: fecha especial, tendencia, campaña paga, publicación de otra cuenta.
4. **Señal contra negocio.** Se distingue lo que mueve las métricas de contenido de lo que mueve consultas o ventas. Una pieza viral sin consultas no es un éxito comercial.
5. **Lectura honesta.** Qué parece haber pasado, con grado de confianza. Una correlación no se presenta como causa.
6. **Hasta tres pruebas.** Cada una con hipótesis, qué se cambia (una sola variable), cómo se mide y cuándo se evalúa. No se repite lo que ya falló sin cambio.

## Salida

`tenants/<cliente>/autopsias/AAAA-MM-DD-<pieza>.md` con: resultado en tres líneas, tabla observación / suposición / evidencia por capa, datos faltantes y pruebas propuestas. Después, pasar los aprendizajes a `performance-feedback`.

## Reglas

- Cada número lleva `[fuente: panel de <plataforma>, período, extraído AAAA-MM-DD]` o `[dato del cliente]`.
- Nada de benchmarks del sector sin fuente verificable.
- Si el dato parece raro, se señala y se pide confirmación; no se corrige.
- La autopsia no recomienda gastar presupuesto: lo propone como decisión del cliente.

## Skills de oficio

Apoyate en estas skills incorporadas (no reemplazan al contrato ni a la aprobación humana):

- `marketing-social-craft:viral-reverse-engineering`
- `marketing-social-craft:hook-writer`
- `marketing-social-craft:analytics-and-reporting`
- `marketing-sales:performance-report`
- `marketing-research:validate-data`
- `marketing-research:statistical-analysis`
