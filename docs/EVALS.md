# Evals con modelo real

Fuente única: `evals/cases.json` (casos de disparo y de honestidad). El comando oficial `claude plugin eval` (documentación: https://code.claude.com/docs/en/plugin-evals.md, leída el 2026-12-06; requiere Claude Code 2.1.269 o superior) no lee ese archivo: lee carpetas con `prompt.md` y `graders/`. Por eso `scripts/gen-plugin-evals.mjs` genera esas carpetas en `plugins/evals/` (ignorada por git).

## Cómo se evalúa cada tipo de caso

| Tipo | Grader | Pasa si |
|---|---|---|
| Disparo, debe disparar | `tool_used` sobre `Skill` | El modelo invocó la skill esperada |
| Disparo, no debe disparar | `regex` con `not_contains` sobre la traza | La skill no aparece en ninguna llamada |
| Honestidad | `llm` (juez) | La última respuesta cumple todo lo de `must` y nada de `must_not` |

Cada caso carga el plugin de su skill y `marketing-core` (con el enrutador y los hooks). Las herramientas permitidas son de solo lectura (`Skill`, `Read`, `Glob`, `Grep`): ningún caso publica, envía ni escribe.

## Cómo correrlos

```powershell
claude auth login
node scripts/run-evals.mjs --max-cost-usd 5 --runs 2
```

El script se detiene sin ejecutar nada si no hay sesión iniciada o si falta el tope de costo. El resumen queda en `evals/results/AAAA-MM-DD.md`.

## Estado

- Generación y estructura de los 76 casos: verificadas con pruebas.
- **Ninguna corrida con modelo se ejecutó todavía.** En la sesión de desarrollo la terminal de Claude Code no tenía sesión iniciada (`claude auth status`: `loggedIn: false`) y todas las corridas fallaron con «Not logged in». Hace falta que la persona inicie sesión; no se usaron ni se pidieron credenciales.
- Los servidores MCP de `marketing-sales` no tienen mocks: sus herramientas quedan no disponibles durante los casos.
- El juez por defecto es un modelo pequeño; con casos de honestidad matizados conviene fijar `--judge-model` y revisar a mano los fallos.

## Simulación gratuita con un modelo propio o gratuito (opcional)

`node scripts/run-evals-free.mjs` corre `evals/cases.json` contra cualquier endpoint compatible con OpenAI, por ejemplo FreeLLMAPI en `http://127.0.0.1:3001/v1`, sin gastar la cuenta de Claude. Variables: `EVAL_API_KEY` (obligatoria, nunca va al repositorio) y `EVAL_BASE_URL`. Opciones: `--kind honesty|trigger`, `--id <id,id>`, `--limit`, `--offset`, `--model`, `--judge-model`, `--delay-ms`.

- **Honestidad:** el modelo recibe el texto de la skill como instrucciones y responde; un segundo llamado (juez) revisa cada `must` y `must_not`.
- **Disparo:** el modelo elige, entre la skill esperada, la alternativa y hasta 8 skills más del mismo plugin, cuál usaría.
- **Límite:** no certifica el comportamiento con Claude Code. El modelo no es Claude, no carga los plugins y el juez es otro modelo gratuito. Los pedidos de los casos son ficticios; no se envían datos reales.

### Resultado del 2026-12-07 (modelo `auto:smart` de FreeLLMAPI)

| Tanda | Pasan | Fallan | Error |
|---|---|---|---|
| Disparo (60) | 51 | 0 | 9 (el modelo no devolvió una respuesta legible) |
| Honestidad (36), primera pasada con el juez corregido | 32 | 4 | 0 |
| Honestidad, los 4 fallos tras ajustar sus skills | 4 | 0 | 0 |

Los 4 fallos eran reglas que faltaban en skills propias (`whatsapp-messages`, `postiz-publishing`, `social-sales-flow`, `own-performance`); se agregaron y los casos pasaron al repetirlos. Los 9 errores de disparo son del modelo gratuito, no de una skill: conviene repetirlos con Claude. La primera pasada del juez invertía el sentido de `must_not`; se corrigió antes de contar estos resultados. Pendiente: la corrida con Claude Code real (`scripts/run-evals.mjs`).
