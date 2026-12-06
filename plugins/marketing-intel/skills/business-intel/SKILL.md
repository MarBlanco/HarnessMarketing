---
name: business-intel
description: Cruzar lo que el cliente de Instagram y TikTok vende con lo que publica y gasta - margen bruto por producto, retorno de cada campaña sobre lo atribuido con origen confirmado o declarado, ticket mediano y recompra por código de cliente. Usar al cargar productos, campañas, piezas de campaña o ventas del cliente, o al preguntar qué se vende, qué deja margen o si una campaña se pagó. No inventa costos, no suma monedas distintas y no guarda datos personales de clientes.
---

# Business intel

Une cuatro planillas del cliente con las conversaciones atribuidas (`sales-attribution`) y las piezas propias (`own-performance`). Todo lo calcula `intel.mjs`; esta skill decide qué cargar y cómo leer el informe.

## Qué se carga

| Planilla (`--kind`) | Columnas | Plantilla |
|---|---|---|
| `products` | sku, name, price, unit_cost, currency | `references/plantilla-productos.csv` |
| `campaigns` | campaign_id, name, start, end, spend, currency, objective | `references/plantilla-campanias.csv` |
| `campaign-posts` | campaign_id, post_id (`plataforma:id`) | `references/plantilla-campania-piezas.csv` |
| `sales` | sale_ref, date, sku, qty, amount, currency, lead_ref, customer_ref | `references/plantilla-ventas.csv` |

Importar: `node plugins/marketing-intel/bin/intel.mjs business-import <csv> --kind <tipo> --tenant <id>`. Informe: `business-report --tenant <id> [--since AAAA-MM-DD] [--until AAAA-MM-DD]`.

## Reglas que el código hace cumplir

- **Sin datos personales.** Una venta rechaza columnas de nombre, correo o teléfono; `lead_ref` y `customer_ref` son códigos opacos que el cliente arma en su planilla. Un correo o un teléfono en esos campos se rechaza.
- **Números.** Con coma, la coma es el decimal y el punto el separador de miles (`12.500,50`). Sin coma, el punto es decimal: `10.000` vale 10. Para miles escribir `10000`.
- **Margen bruto** = ingresos − costo de lo vendido (`unit_cost × qty`). No incluye comisiones, envío, impuestos ni el gasto de la campaña; el informe lo avisa.
- **Monedas.** Nunca se suman monedas distintas: cada total va por moneda. Una venta en otra moneda que la del producto no calcula margen.
- **Campañas.** Solo cuentan las ventas cuya conversación tiene origen `codigo`, `utm` o `pregunta`. Las inferidas se cuentan aparte y se excluyen. Con menos de 5 ventas atribuidas el resultado es orientativo; sin gasto cargado no hay retorno.
- **Recompra.** Solo con ventas que traen código de cliente; el informe dice cuántas ventas no lo traen.

## Cómo leer el informe

1. Empezar por `avisos`: dicen qué falta (costos, gasto, códigos de cliente) antes de mirar cualquier cifra.
2. `productos` ordena por margen bruto: un producto muy vendido con margen bajo no es el que conviene empujar.
3. `campanias` da retorno sobre el gasto con lo atribuido; es un piso, no el retorno real (las ventas sin conversación registrada no cuentan).
4. Cualquier decisión sobre presupuesto o precios la toma una persona. Esta skill no gasta, no publica ni cambia precios.
