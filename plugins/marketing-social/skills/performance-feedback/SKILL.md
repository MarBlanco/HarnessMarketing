---
name: performance-feedback
description: Devolver los resultados medidos al próximo plan - convertir reportes y autopsias en aprendizajes con nivel de evidencia, y proponer qué cambiar en la estrategia y el calendario del cliente. Usar después de performance-report o content-autopsy, al cerrar un período o al replantear qué publicar. No publica ni modifica nada fuera de los archivos del cliente; los cambios de estrategia quedan como propuesta para que los apruebe una persona.
---

# Performance feedback

El ciclo se cierra cuando lo medido cambia lo que se hace. Esta skill no calcula métricas: toma lo que ya dejaron `performance-report` y `content-autopsy` y lo convierte en decisiones revisables.

## Antes de empezar

1. Los reportes de `tenants/<cliente>/reportes/` y las autopsias de `tenants/<cliente>/autopsias/` del período.
2. `tenants/<cliente>/estrategia.md`, `tenants/<cliente>/calendario.md` y, si existe, `tenants/<cliente>/aprendizajes.md`.

## Proceso

1. **Extraé aprendizajes.** Una línea por aprendizaje: qué se observó, cuántas piezas lo respaldan, plataforma, período y nivel de evidencia: `observado` (una pieza), `repetido` (tres o más piezas con el mismo resultado) o `hipótesis`.
2. **Descartá lo que no alcanza.** Un resultado de una sola pieza no cambia la estrategia: se anota como hipótesis y se agenda una prueba.
3. **Revisá los anteriores.** Un aprendizaje se confirma, se corrige o vence. Los que llevan más de un trimestre sin nueva evidencia pasan a «verificar».
4. **Proponé cambios.** Para cada uno: qué pilar, formato o frecuencia se ajusta, por qué (con el aprendizaje que lo respalda) y cómo se evaluará. Hasta cinco propuestas, ordenadas por impacto esperado.
5. **Actualizá.** `tenants/<cliente>/aprendizajes.md` con los aprendizajes; el calendario con las pruebas agendadas como `propuesta`. La estrategia no se reescribe sola: se deja el diff propuesto y lo aprueba una persona.

## Reglas

- Sin dato no hay aprendizaje. Cada línea cita su reporte o autopsia.
- No se mezclan métricas de plataformas distintas como equivalentes.
- Una prueba cambia una variable por vez y tiene fecha de evaluación.
- Gastar presupuesto o cambiar precios es decisión del cliente; se propone, no se ejecuta.

## Skills de oficio

- `marketing-sales:performance-report`
- `marketing-social-craft:experimentation-and-ab-testing`
- `marketing-social-craft:content-recycling`
- `marketing-social:content-strategy`
- `marketing-social:content-calendar`
