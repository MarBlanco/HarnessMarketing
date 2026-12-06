---
name: learning-loop
description: Conectar investigación, contenido, publicación, medición y aprendizaje de un cliente en Instagram y TikTok - convertir lo que se observó en la audiencia, la competencia o las piezas propias en hipótesis con una sola variable y un control, registrar las piezas que las prueban, medirlas contra lo normal de la cuenta y decidir si la hipótesis se apoya, se refuta o no alcanza, con reglas que solo adopta una persona. Usar al planificar una tanda de pruebas, al cerrar una tanda de piezas o al preguntar qué se aprendió. No publica nada y no convierte una correlación en una causa.
---

# Learning loop

Sin registro, cada tanda de contenido empieza de cero. Esta skill lleva el ciclo completo: **investigar → hipótesis → pieza → publicación (humana) → medición → aprendizaje**. Se apoya en lo que ya existe: no mide ni redacta por su cuenta.

## El ciclo

| Paso | Qué se hace | Con qué |
|---|---|---|
| 1. Investigar | Qué pregunta la audiencia, qué hace la competencia, qué rindió | `audience-insights`, `competitor-radar`, `own-performance`, `av-breakdown` |
| 2. Hipótesis | Una frase con lo esperado, de dónde sale y qué evidencia la respalda | `learning-add` |
| 3. Pieza | Se redacta con aprobación humana, probando **una** variable y dejando el resto igual | `content-pipeline` y las skills de oficio |
| 4. Publicación | La publica una persona; se anota el id de la pieza | (fuera del harness) |
| 5. Medición | Se cargan las métricas del panel y se asocia la pieza al experimento | `own-import`, `learning-attach` |
| 6. Aprendizaje | Se compara contra lo normal de la cuenta, formato y plataforma | `learning-report` |
| 7. Regla | Si 3 piezas medidas la apoyan, una persona decide adoptarla | `learning-approve` |

## Comandos

- `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs learning-add --tenant <cliente> --root . --statement "..." --source-type audiencia|competencia|piezas_propias|oportunidad --source-ref "..." --evidence "..." --variable gancho|formato|duracion|llamado_a_la_accion|tema|horario|oferta|miniatura|otro --control "..." [--value "..."]`
- `... learning-attach E-0001 --post instagram:ID`
- `... learning-report`
- `... learning-approve E-0001 --by "<nombre de la persona que aprueba>"`

## Reglas

- **Una hipótesis nace de evidencia.** Sin fuente, evidencia, una variable y un control, el registro se rechaza.
- **Una variable por experimento.** Si cambian el gancho y el formato a la vez, no se sabe qué hizo la diferencia: se parten en dos experimentos.
- **Una pieza prueba una sola hipótesis.**
- **Resultado mínimo:** 3 piezas medidas con confianza suficiente. Con menos, el veredicto es «inconcluso» y se dice cuántas faltan. Apoyada = 2 de cada 3 por encima de lo normal; refutada = 2 de cada 3 por debajo; si no, «sin diferencia clara».
- **Correlación, no causa.** Las piezas no se publican en condiciones controladas: el día, el tema y el momento también cambian. Una regla es una pauta a volver a probar, no una ley.
- **Las reglas las adopta una persona.** El código solo marca «candidata»; `learning-approve` exige un nombre y una hipótesis apoyada.
- La puntuación en la que se apoya (`own-v1`) no está calibrada: se dice en cada informe.
- Esta skill no publica, no programa y no gasta. Todo contenido nuevo pasa por aprobación humana (gate M6).

## Skills de oficio

- `marketing-social-craft:experimentation-and-ab-testing`, `marketing-social-craft:analytics-and-reporting`
- `marketing-social:performance-feedback`, `marketing-social:content-pipeline`
