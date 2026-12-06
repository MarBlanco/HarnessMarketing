# Contribuir

Gracias por sumar. Este harness es **exclusivo de redes sociales** (vender, publicar y gestionar comunidad) y de uso general: nada atado a una marca o cliente.

## Reglas

1. **Licencias.** Solo MIT, Apache-2.0, BSD o ISC. Nunca GPL/AGPL, ELv2, CC-NC, Commons Clause ni material sin licencia.
2. **Material de terceros sin modificar.** Se copia con `scripts/vendor.mjs`, con commit fijado, su LICENSE y el hash de cada archivo en `third-party.manifest.json`; después `node scripts/gen-third-party.mjs`. Si hace falta ajustar algo, se escribe una skill propia que lo envuelva.
3. **Se suma, no se reescribe.** Antes de crear algo, buscá si ya existe una skill o agente adecuado.
4. **Sin datos reales.** Ningún cliente real, credencial, token ni dato personal. Los perfiles de `tenants/examples/` son ficticios.
5. **Una afirmación, una fuente.** Cifras y datos de plataformas con fuente oficial, URL y fecha, o marcados `[hipótesis]`. No se inventan métricas ni testimonios.
6. **Nada se publica sin aprobación humana.** No debilites `guard-publish`.
7. **El gate M4 no se auto-certifica.**

## Skills propias

En español, con descripción de enrutamiento clara, referencias en `references/` y casos de disparo y de honestidad en `evals/cases.json`. Nombre único por plugin.

## Referencias de plataforma

Un dato de plataforma (límite, formato, política) entra solo si se leyó en documentación oficial: va en `references/` con URL, fecha de lectura y estado (`verificado`, `no figura`, `no se pudo leer`). Lo que no se pudo leer se deja marcado; no se completa de memoria.

## Hooks y agentes

Un hook nuevo lleva pruebas en `plugins/marketing-core/tests/` (caso que dispara, caso que no, entrada inválida) y falla cerrado si es de seguridad. Los agentes de revisión son de solo lectura (sin `Edit`, `Write` ni `Bash` salvo justificación).

## Contratos

Un YAML por formato en `contracts/`, con las claves de los existentes (`format`, `version`, `platform`, `risk_tier`, `structure`, `claims_policy`, `gates`, `human_review_required_when`, `approval`). El nombre del archivo coincide con `format`.

## Antes de abrir un PR

```powershell
node scripts/verify-all.mjs
```

Ese comando corre `check-skills`, `check-consistency`, `check-public` (nada privado ni de clientes reales ni credenciales), las pruebas, `claude plugin validate --strict` por plugin y gitleaks si están instalados (se omiten, y lo dice, si falta la herramienta). Para probar la instalación desde cero: `node scripts/clean-install.mjs`.

Para cada plugin tocado: `claude plugin validate --strict`. El PR usa la plantilla de `.github/`. Trabajá en una rama; los commits directos a `main` no se aceptan. Máximo 3 vueltas de corrección por problema: si no se resuelve, documentá lo que falta.

Seguridad: ver [SECURITY.md](SECURITY.md). Conducta: ver [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Quien mantiene: ver [docs/MAINTENANCE.md](docs/MAINTENANCE.md).

## Alcance

Este repositorio es público e independiente: no incorpora código, arquitectura ni documentación de proyectos privados, ni planes comerciales. Una propuesta que lo requiera se rechaza.
