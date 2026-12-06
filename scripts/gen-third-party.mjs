#!/usr/bin/env node
// Regenera THIRD_PARTY.md desde third-party.manifest.json. Uso: node scripts/gen-third-party.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(join(repo, 'third-party.manifest.json'), 'utf8'));

const groups = new Map();
for (const i of manifest.items) {
  const k = [i.to.split('/')[1], i.source, i.license, i.copyright, i.commit].join('|');
  const g = groups.get(k) ?? { unidades: 0, archivos: 0 };
  g.unidades += 1;
  g.archivos += i.files.length;
  groups.set(k, g);
}
const rows = [...groups].map(([k, g]) => {
  const [plugin, source, license, copyright, commit] = k.split('|');
  return `| ${plugin} | ${source} | ${license} | ${copyright} | \`${commit.slice(0, 12)}\` | ${g.unidades} | ${g.archivos} |`;
});

const text = `# Material de terceros

Todo lo listado es copia **byte a byte, sin modificar** del commit indicado. El detalle (archivo, hash sha256, archivo de licencia) está en \`third-party.manifest.json\` y lo verifica \`scripts/check-consistency.mjs\`. Cada plugin conserva el texto de la licencia en \`LICENSE\` o \`licenses/\`. Este archivo se regenera con \`scripts/gen-third-party.mjs\`.

| Plugin | Fuente | Licencia | Copyright | Commit | Unidades | Archivos |
|---|---|---|---|---|---|---|
${rows.join('\n')}

Notas:
- «harness-propio-del-autor» es el harness del propio autor (Apache-2.0). Dentro de sus plugins hay material de terceros que conserva su LICENSE y su SOURCE.md en el árbol (por ejemplo skills de Anthropic bajo Apache-2.0 y skills MIT de otros autores). La copia es de la carpeta de trabajo sobre el commit indicado, que tenía cambios sin confirmar; por eso el hash por archivo es la referencia exacta.
- No se incorporaron los archivos \`.mcp.json\` de terceros (instalarían conectores) ni skills fuera del alcance de redes sociales (CRM, reuniones, pronóstico, SEO web general, desarrollo de software).

## Cambios locales

Ninguno sobre los archivos copiados.

## Material solo estudiado como referencia de patrones (sin copia)

| Proyecto | Licencia | Uso |
|---|---|---|
| marcosmodly/marketing-skill | MIT | Patrón de evals de honestidad y de disparo; confirmación previa a publicar |
| cgallic/kai-cmo-harness | MIT en \`harness/\`, \`knowledge/\`, \`docs/\`, \`plugins/\`, \`scripts/quality_gates/\`; ELv2 en el resto | Ideas de contratos por formato y de finalización con evidencia |
| brainbytes-dev/everything-claude-marketing | MIT | Mapa de roles de marketing |
`;
writeFileSync(join(repo, 'THIRD_PARTY.md'), text);
console.log('OK: THIRD_PARTY.md regenerado');
