import type { Register } from 'claude-code'

// «Hablar» y «Ejecutar»: dos botones sobre la caja del prompt.
// Enter y cualquier otro envío funcionan como siempre. El texto escrito no se toca:
// solo se le antepone una línea y se envía. La banda compone la de otros plugins con next(e).
export const register: Register = (on) => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const others = await next(e)
    if (e.props.hasSurvey || e.props.isWorking) return others
    const { Box, Button, Text } = $.ui.resolve(e)

    return (
      <Box>
        {others}
        <Box gap={1}>
          <Button
            key="hablar"
            label="Hablar"
            onPress={async () => {
              const draft = await $.prompt.read()
              if (draft.text.trim() === '') {
                $.ui.toast('Escribí el mensaje antes de tocar Hablar')
                return
              }
              await $.prompt.fill({ text: '', mode: 'replace' })
              await $.prompt.submit({ text: `Hablar, no ejecutar\n${draft.text}`, asUser: true })
            }}
          />
          <Text> </Text>
          <Button
            key="ejecutar"
            label="Ejecutar"
            onPress={async () => {
              const draft = await $.prompt.read()
              if (draft.text.trim() === '') {
                $.ui.toast('Escribí el mensaje antes de tocar Ejecutar')
                return
              }
              await $.prompt.fill({ text: '', mode: 'replace' })
              await $.prompt.submit({ text: `Ejecutar\n${draft.text}`, asUser: true })
            }}
          />
        </Box>
      </Box>
    )
  })
}
