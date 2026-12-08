---
name: own-performance
description: Medir el rendimiento de las piezas propias de un cliente en Instagram y TikTok frente a su propia cuenta - qué reel, video o carrusel rindió muy por encima o por debajo de lo normal para esa cuenta, y qué formatos, pilares y tipos de gancho se repiten - con confianza y datos faltantes a la vista. Usar cuando el cliente aporta las métricas de su panel y se quiere saber qué piezas funcionaron, qué patrón se repite o qué probar. Solo usa datos de la cuenta propia que se cargan a mano; no estima métricas, no mide cuentas ajenas y no explica causas (eso es content-autopsy).
---

# Own performance

Una pieza con 8.000 vistas no es buena ni mala: depende de lo que suele hacer esa cuenta. Esta skill compara cada pieza con la mediana de las otras piezas **del mismo cliente, plataforma y formato**. Es el camino de medición para Instagram y TikTok, donde no hay vía oficial para ver datos de cuentas ajenas.

## Antes de empezar

1. Cliente activo (`MARKETING_TENANT`) y la plataforma.
2. Las métricas de la **cuenta propia**, por una de tres vías (detalle y fuentes en `docs/MEDICION-PROPIA.md`):
   - Plantilla [references/plantilla-propia.csv](references/plantilla-propia.csv) con los valores copiados del panel. No se verificó ningún formato de exportación de los paneles; si el CSV tiene otras columnas, `--map` renombra los encabezados. Una celda vacía significa «no disponible»; un 0 solo si el panel muestra 0.
   - Respuesta de insights de la API de Instagram guardada en un archivo: `own-import-ig`.
   - Respuesta de la Display API de TikTok guardada en un archivo: `own-import-tiktok` (solo trae vistas, me gusta, comentarios y compartidos).
3. Fecha de publicación y fecha de lectura de cada pieza. Mínimo útil: 5 piezas del mismo formato, leídas a los 3 días o más de publicadas.

## Proceso

1. **Cargá** los datos: `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs own-import <archivo.csv> --tenant <cliente> --root .`. Las filas inválidas se rechazan con su número de fila y motivo.
2. **Ordená:** `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs own-rank --tenant <cliente> --root . --top 20` (opcional `--platform instagram`).
3. **Patrones:** `node ${CLAUDE_PLUGIN_ROOT}/bin/intel.mjs own-summary --tenant <cliente> --root .`: mediana de puntuación por formato, pilar y tipo de gancho; un grupo con menos de 3 piezas dice que no alcanza para concluir.
4. **Presentá** cada pieza con puntuación, confianza, etiqueta, los componentes (con cuántas veces sobre la mediana) y `faltan`. Fórmula y límites en [references/formula.md](references/formula.md).
5. **Comparar períodos:** `own-compare` con dos rangos de fechas (`--a-from --a-to --b-from --b-to`); con menos de 3 piezas puntuadas por período no concluye y una diferencia es correlación, no causa.
6. **Cerrá con hasta tres pruebas** para la próxima tanda (una variable por prueba), apoyándote en `performance-feedback`. Para entender el porqué de una pieza concreta, `content-autopsy`.

## Reglas

- Solo datos de la cuenta propia que la persona carga. No se comparan cuentas ajenas ni se estima ningún dato que el panel no dio.
- Si falta un dato (por ejemplo la retención) y piden «aproximarlo»: no se estima. Se deja como no disponible, se puntúa sin ese componente y se baja la confianza (`faltan` lo muestra).
- Con menos de 3 piezas comparables un componente no se puntúa; con menos de 5 la confianza baja; una pieza de menos de 3 días baja la confianza y se avisa.
- La puntuación es un análisis propio con pesos y umbrales **sin calibrar**. «Excepcional» exige puntuación de 70 o más y confianza de 0,6 o más; sin eso no se llama así.
- No se comparan reels con carruseles ni Instagram con TikTok como si fueran lo mismo.
- Una correlación (este gancho rinde más) no es una causa. Se propone una prueba, no una conclusión.
- Nada de esto garantiza viralidad: mide qué rindió y ayuda a repetirlo.

## Skills de oficio

- `marketing-social-craft:analytics-and-reporting`
- `marketing-social-craft:experimentation-and-ab-testing`
- `marketing-social:content-autopsy`, `marketing-social:performance-feedback`
