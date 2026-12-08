# Auditoría del Sprint 0 (2026-12-06)

Alcance: estado del repositorio al cierre del PR 9 (`54de88a`). Se midió; no se supuso.

## Qué se midió

| Aspecto | Resultado |
|---|---|
| Skills | 227 en 8 plugins; nombres únicos; todas las referencias existen |
| Pruebas | 70 (plugins y scripts), 0 fallas |
| Validación de plugins | `claude plugin validate --strict` pasa en el marketplace y en los 8 plugins |
| Secretos | `gitleaks`: sin hallazgos |
| Dependencias de ejecución | Ninguna. No hay `package.json` con dependencias ni lockfile; todo es Node ≥ 22 sin paquetes |
| Instalación limpia | Copia de los archivos versionados a un directorio nuevo: todas las verificaciones pasan (`npm run clean-install`) |
| CI | Acciones fijadas por hash de commit; Dependabot semanal para actualizarlas; trabajo nuevo que valida los plugins con una versión fija de Claude Code |

## Carga de contexto (nombre + descripción de cada skill)

Es un indicador de tamaño en caracteres, no una medición de tokens (`npm run context`).

| Plugin | Skills | Caracteres |
|---|---|---|
| marketing-social-craft | 106 | 97.972 |
| marketing-sales | 57 | 22.735 |
| marketing-smb | 19 | 15.294 |
| marketing-social | 16 | 8.023 |
| marketing-research | 11 | 3.738 |
| marketing-intel | 9 | 4.535 |
| marketing-web | 8 | 2.515 |
| marketing-core | 1 | 299 |
| **Total** | **227** | **155.111** |

Lectura: instalar todo carga unos 155 mil caracteres de descripciones. Dos tercios son `marketing-social-craft`, vendorizado sin modificar. Para reducirlo no se edita lo vendorizado: se instalan solo los plugins que el cliente usa. El conjunto mínimo recomendado para vender por Instagram y TikTok es `marketing-core`, `marketing-social`, `marketing-intel` y `marketing-sales`. La medición real en tokens y el conjunto mínimo definitivo se hacen con la app.

## Hallazgos y qué se hizo

1. **Sin un solo comando de verificación.** Se suma `scripts/verify-all.mjs` (`npm run verify`): corre todo y dice qué omitió si falta `claude` o `gitleaks`.
2. **Sin prueba de instalación limpia.** Se suma `scripts/clean-install.mjs`. Detecta dependencias de archivos locales o ignorados.
3. **Acciones de CI por etiqueta** (ADR-011 lo dejó pendiente). Quedan fijadas por hash y con Dependabot.
4. **`claude plugin validate` no corría en CI.** Ahora sí, con Claude Code fijado en 2.1.332.
5. **`gitleaks` no corre en CI.** Sigue fuera: la acción oficial exige licencia para organizaciones y no se instala un binario sin verificar su firma. Se ejecuta en local (`verify-all`).

## Pendientes reales (no resueltos aquí)

- `marketing-web` (`web-qa`, `qa-explore`) cita el catálogo de gates de `harness-core`, que no está en este repositorio (ADR-012).
- Medición de tokens y conjunto mínimo: con la app.
- Prueba de instalación con el marketplace real de Claude Code: con la app. Aquí solo se probó la validación y la copia limpia.
