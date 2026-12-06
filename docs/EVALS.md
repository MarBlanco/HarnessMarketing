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
