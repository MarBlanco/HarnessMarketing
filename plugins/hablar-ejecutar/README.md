# hablar-ejecutar

Mod de interfaz para Claude Code. Agrega dos botones sobre la caja del prompt:

- **Hablar**: envía tu texto con la línea `Hablar, no ejecutar` delante. Claude conversa y no ejecuta nada.
- **Ejecutar**: envía tu texto con la línea `Ejecutar` delante.

No cambia el texto que escribís: solo le antepone una línea. Si tocás Enter, o no tocás ningún botón, todo funciona como siempre. Con la caja vacía avisa y no envía. Convive con otros mods que usen la misma fila (usa `next(e)`).

Instalación: `/plugin install hablar-ejecutar@marketing-harness`. Requiere una versión de Claude Code con mods de interfaz.
