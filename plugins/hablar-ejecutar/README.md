# hablar-ejecutar

Mod de interfaz para Claude Code. Agrega dos botones sobre la caja del prompt:

- **Hablar** (amarillo suave): escribe `Hablar, no ejecutar` como primera línea de la caja. Claude conversa y no ejecuta nada.
- **Ejecutar** (verde suave): escribe `Ejecutar` como primera línea.

Los botones no envían nada: solo agregan esa línea y el texto queda igual debajo. El envío lo das vos con Enter, así las imágenes pegadas y los `@archivo` llegan como siempre. Si ya hay una de las dos líneas, el otro botón la reemplaza en vez de sumar otra. Los botones van dentro de un cajón redondo corto de borde gris. Convive con otros mods que usen la misma fila (usa `next(e)`).

Instalación: `/plugin install hablar-ejecutar@marketing-harness`. Requiere una versión de Claude Code con mods de interfaz.
