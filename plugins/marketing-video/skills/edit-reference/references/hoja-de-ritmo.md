# Hoja de ritmo: plantilla y traducción

Criterios de trabajo, no datos oficiales de ninguna plataforma.

## Tabla por corte

| Corte | Tiempo | Plano y encuadre | Texto en pantalla | Subtítulo | Movimiento | Sobreimpresos | Sonido |
|---|---|---|---|---|---|---|---|
| 1 | 0:00–0:02 | primer plano, centrado | «…» | palabra por palabra, color de acento, centro | punch-in lento | — | música entra + riser |

Una fila por corte o evento de edición. Los primeros 2 segundos (gancho) van siempre completos.

## Datos medidos (de `catalog`)

- Duración total, cantidad de planos, cortes por minuto, plano medio y mediana.
- Silencios largos y dónde caen.
- Cómo se midió (umbral de escena, silencio en dB).

## Curva de ritmo

Describir la energía a lo largo del video: ¿arranca rápido y baja?, ¿se mantiene?, ¿cierra con un tramo lento y un llamado a la acción sostenido? Tres o cuatro tramos alcanzan.

## Movimientos firma (3 a 5)

Reglas repetibles, escritas para aplicarse a cualquier material.

## Traducción a este harness

| Se ve en la referencia | Parámetro de este harness |
|---|---|
| Corte seco en cada frase | clips cortos con `transition: { "type": "cut" }` y `fx.punch: true` |
| Empuje lento hacia el sujeto | `fx.zoom: "in"` (fotos) o `fx.punch` (videos) |
| Deslizamiento rápido entre escenas | `transition.type`: `whipleft`, `whipright` o `whipup` |
| Fundido suave | `transition.type`: `fade` o `dissolve`, `dur` 0.3–0.5 |
| Whoosh en cambios de escena, click en cortes | `timeline sfx-auto` |
| Corte al pulso de la música | `beats <audio>` y `timeline snap` |
| Subtítulo palabra por palabra con color de acento | `captions` con palabras (de `transcribe`) y `style.captions.highlightColor` |
| Subtítulo grande en el tercio inferior | por defecto de `toAss` (respeta la zona segura de la plataforma) |
| Texto grande centrado en el gancho | estilo de subtítulo `title` |
| Rampa de velocidad | `ramp: { "from": 1, "to": 2 }` en el clip |
| Destello de luz, grano, viñeta | `fx.leak`, `fx.grade` y los efectos de `docs/VIDEO.md` |
| Música que baja cuando hay voz | `audio.music.duck` (activo por defecto) |
| Paleta de color uniforme | `fx.grade` y `timeline color-match` |
| Algo sin equivalente (rotoscopía, caras, gráficos animados complejos) | anotarlo como «sin equivalente»; no inventar un efecto |

## Bloque `video` propuesto (para brand.json)

```json
"video": {
  "captions": { "font": "…", "size": 64, "primaryColor": "#FFFFFF", "highlightColor": "#…" },
  "grade": "warm",
  "zoom": "in",
  "transition": { "type": "fade", "dur": 0.3 },
  "music": { "volume": 0.2, "duck": true }
}
```

Lo que no se pueda sostener con lo medido o mirado va marcado «hipótesis».
