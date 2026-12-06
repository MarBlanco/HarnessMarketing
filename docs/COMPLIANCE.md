# Cumplimiento y responsabilidad

Este harness es código abierto bajo Apache-2.0 y se ofrece «tal cual», sin garantías. **No es asesoramiento legal** y ninguna de sus skills, agentes ni hooks certifica que una pieza cumpla una ley, una política de plataforma o un contrato.

## Qué hace el harness

- **Gate M4:** recorre una lista de control (`plugins/marketing-social/skills/content-review/references/gates.md` y `compliance.md`) y marca puntos como «sin hallazgo», «hallazgo» o «requiere persona». El resultado máximo es «sin hallazgos en la lista».
- **Aprobación humana (M6):** nada se publica, envía ni gasta sin que una persona lo apruebe. El hook `guard-publish` lo aplica en las herramientas que reconoce.
- **Fuentes:** cada dato de plataforma y cada regla lleva URL y fecha de lectura, y se marca «verificar cada trimestre».

## Qué no hace

- No sustituye a un abogado ni a un especialista en cumplimiento de tu país.
- No cubre toda la normativa: `compliance.md` lista lo que se leyó y lo que no.
- No controla las cuentas conectadas ni sus permisos. Las credenciales de redes nunca viven en el repositorio.

## Antes de ofrecer un servicio a terceros con este harness

1. Que una persona calificada revise `gates.md` y `compliance.md` para cada país donde vayas a operar y los complete o corrija.
2. Verificar de nuevo los datos de plataforma (límites, formatos, políticas): cambian.
3. Definir quién aprueba cada pieza de cada cliente y dejar constancia (la evidencia queda en `.marketing/evidence/`).
4. Tener términos y política de privacidad propios para tu servicio; este repositorio no los incluye.
5. Si publicás perfiles de clientes reales, no los subas al repositorio: `tenants/` está excluido salvo los ejemplos ficticios.

## Cómo reportar un problema de cumplimiento o de seguridad

Abrí un reporte privado con el mantenedor del repositorio. No publiques credenciales ni datos de clientes en el reporte.
