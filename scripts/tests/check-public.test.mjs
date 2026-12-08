import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkPublic, FORBIDDEN } from '../check-public.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const mk = (files) => {
  const root = mkdtempSync(join(tmpdir(), 'pub-'));
  for (const [p, t] of Object.entries(files)) { mkdirSync(dirname(join(root, p)), { recursive: true }); writeFileSync(join(root, p), t); }
  return root;
};

test('el repositorio real pasa la higiene pública', () => {
  assert.deepEqual(checkPublic(repo), []);
});

test('detecta referencias privadas, clientes reales y credenciales versionadas', () => {
  const priv = ['Sentry', 'CM'].join('');
  const root = mk({ 'docs/a.md': `habla de ${priv}`, 'tenants/real/brand.json': '{}', 'tenants/examples/x.json': '{"example":false}', 'tenants/examples/ok.json': '{"example":true}', 'config/tokens.json': '{}', '.env': 'A=1', 'docs/limpio.md': 'nada' });
  const e = checkPublic(root, ['docs/a.md', 'tenants/real/brand.json', 'tenants/examples/x.json', 'tenants/examples/ok.json', 'config/tokens.json', '.env', 'docs/limpio.md']).join('\n');
  assert.match(e, /docs\/a\.md: nombra/);
  assert.match(e, /tenants\/real\/brand\.json: solo se versionan/);
  assert.match(e, /x\.json: un ejemplo debe declarar/);
  assert.match(e, /tokens\.json: nombre de credencial/);
  assert.match(e, /\.env: nombre de credencial/);
  assert.ok(!/ok\.json|limpio/.test(e));
  rmSync(root, { recursive: true, force: true });
});

test('el patrón cubre variantes con tilde y mayúsculas', () => {
  assert.ok(FORBIDDEN.test(['SOLÍS', 'TICA'].join('')));
  assert.ok(!FORBIDDEN.test('una tienda de regalos ficticia'));
});
