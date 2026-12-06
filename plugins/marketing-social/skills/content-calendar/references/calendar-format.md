# Formato del calendario

## Estados (en orden)

| Estado | Significa | Quién lo mueve |
|---|---|---|
| idea | Tema y ángulo, sin texto | Estratega |
| borrador | Pieza escrita según su contrato | Redacción |
| en-revisión | Pasó los gates automáticos; espera a una persona | `content-review` |
| aprobada | Una persona la aprobó por escrito | Aprobador del cliente |
| programada | Cargada en la plataforma o herramienta con la aprobación registrada | Persona o motor autorizado |
| publicada | Ya está en línea | Persona o motor autorizado |
| medida | Se registró el resultado a la fecha de evaluación | `performance-report` |
| descartada | No se hará; se anota el motivo | Quien decide |

Una pieza no salta estados. Si vuelve de revisión con cambios, regresa a `borrador`.

## Tabla

| ID | Fecha | Plataforma | Formato (contrato) | Pilar | Tema y ángulo | Material | Estado | Responsable | Falta |
|---|---|---|---|---|---|---|---|---|---|
| 2026-W50-01 | 2026-12-14 | instagram | post-ig | Elegir regalo | … | fotos de producto X | idea | — | confirmar disponibilidad |

- **ID:** año, semana y orden. No se reutiliza.
- **Fecha:** de publicación prevista; si es hipótesis, se marca.
- **Falta:** lo único que impide avanzar al siguiente estado.

## Listas al pie

- **Espera aprobación:** piezas en `en-revisión`, con quién y desde cuándo.
- **Bloqueadas:** motivo concreto (material, dato del cliente, permiso).
- **Medidas:** piezas que ya tienen resultado, con enlace a su reporte.
