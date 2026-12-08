import type { Register } from 'claude-code'

// «Hablar» y «Ejecutar»: dos botones sobre la caja del prompt.
// No envían nada: solo escriben una línea al inicio de la caja («Hablar, no ejecutar» o «Ejecutar»)
// y el texto queda igual debajo. Vos das Enter, así las imágenes y @archivos llegan como siempre.
// Si ya hay una de las dos líneas, se reemplaza en vez de apilar otra.
// La banda compone la de otros plugins con next(e).
const HABLAR = 'Hablar, no ejecutar'
const EJECUTAR = 'Ejecutar'

export const register: Register = (on) => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const others = await next(e)
    if (e.props.hasSurvey || e.props.isWorking) return others
    const { Box, Button, Text } = $.ui.resolve(e)

    return (
      <Box>
        {others}
        <Box gap={1}>
          <Box borderStyle="round" borderColor="#e6d28a" paddingX={1}>
            <Button
              key="hablar"
              onPress={async () => {
                const { text } = await $.prompt.read()
                const rest = text.replace(/^(Hablar, no ejecutar|Ejecutar)\n?/, '')
                await $.prompt.fill({ text: `${HABLAR}\n${rest}`, mode: 'replace' })
              }}
            >
              <Text color="#e6d28a" weight="bold">Hablar</Text>
            </Button>
          </Box>
          <Box borderStyle="round" borderColor="#9fd8a0" paddingX={1}>
            <Button
              key="ejecutar"
              onPress={async () => {
                const { text } = await $.prompt.read()
                const rest = text.replace(/^(Hablar, no ejecutar|Ejecutar)\n?/, '')
                await $.prompt.fill({ text: `${EJECUTAR}\n${rest}`, mode: 'replace' })
              }}
            >
              <Text color="#9fd8a0" weight="bold">Ejecutar</Text>
            </Button>
          </Box>
        </Box>
      </Box>
    )
  })
}
