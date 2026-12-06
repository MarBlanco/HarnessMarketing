# Fórmula own-v1 (hipótesis a calibrar)

Cada componente compara la pieza con la **mediana de las otras piezas del mismo cliente, plataforma y formato**. Una pieza típica (razón 1) vale 30. Pesos, escalas y umbrales son decisiones de diseño sin datos reales detrás: se ajustan con uso.

| Componente | Peso | Qué compara | Escala |
|---|---|---|---|
| `alcance_relativo` | 35 | Vistas (o alcance si no hay vistas) | 10 veces la mediana vale 100 |
| `retencion` | 20 | Porcentaje de reproducción completa; si falta, tiempo medio de visualización sobre duración | 3 veces vale 100 |
| `interaccion_profunda` | 25 | (guardados + compartidos) sobre alcance o vistas | 3 veces vale 100 |
| `audiencia_nueva` | 10 | Porcentaje de personas que no seguían la cuenta | 3 veces vale 100 |
| `conversion` | 10 | (seguidores nuevos + mensajes + clics en enlace) sobre alcance o vistas; exige los tres datos | 3 veces vale 100 |

- **Faltantes:** si un dato no está, el componente no se puntúa y su peso se reparte entre los presentes. La confianza es el peso presente sobre 100.
- **Menos de 3 piezas comparables en un componente:** no se puntúa ese componente.
- **Menos de 5 piezas comparables:** confianza por 0,8.
- **Pieza de menos de 3 días entre publicación y lectura:** confianza por 0,6.
- **Etiquetas:** indeterminado (confianza menor a 0,3 o sin puntuación), bajo (menos de 15), normal (15 a 44), alto (45 a 69), excepcional (70 o más y confianza de 0,6 o más).
- **Qué no ve:** el tiempo de maduración distinto entre piezas, campañas pagas que empujaron una pieza, ni cambios de algoritmo. Si hubo impulso pago, marcalo en el análisis: no está en la fórmula.
