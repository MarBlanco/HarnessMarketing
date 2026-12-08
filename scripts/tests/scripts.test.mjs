import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { describeSkill, report } from '../context-report.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

test('context-report: lee nombre y descripción, incluida la multilínea', () => {
  assert.deepEqual(describeSkill('---\nname: a\ndescription: uno dos\n---\ncuerpo'), { name: 'a', description: 'uno dos' });
  assert.equal(describeSkill('---\nname: b\ndescription: >\n  uno\n  dos\n---\n').description, 'uno dos');
  assert.equal(describeSkill('sin frontmatter'), null);
});

test('context-report: cubre todos los plugins con skills y suma más de cero', () => {
  const rows = report(repo);
  assert.ok(rows.length >= 7);
  assert.ok(rows.every((r) => r.skills > 0 && r.chars > 0));
});

test('package.json: sin dependencias y exige Node 22', () => {
  const p = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8'));
  assert.equal(p.dependencies, undefined);
  assert.equal(p.devDependencies, undefined);
  assert.match(p.engines.node, /22/);
});

test('CI: toda acción de GitHub está fijada por hash de commit', () => {
  const y = readFileSync(join(repo, '.github', 'workflows', 'verify.yml'), 'utf8');
  const uses = [...y.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length > 0);
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/, u);
});
