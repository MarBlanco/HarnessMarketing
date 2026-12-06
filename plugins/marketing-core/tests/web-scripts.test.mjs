import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { isUntrustedRunnerPath } from '../../marketing-web/scripts/qa-regression.mjs';

test('qa-regression: runner dentro de .harness/qa se rechaza con cualquier separador', () => {
  for (const p of [String.raw`C:\proy\.harness\qa\runner`, '/home/u/proy/.harness/qa', String.raw`D:\X\.HARNESS\QA\r`]) assert.equal(isUntrustedRunnerPath(p), true, p);
  for (const p of [String.raw`C:\proy\qa-runner`, '/a/.harness/qa2/x']) assert.equal(isUntrustedRunnerPath(p), false, p);
});

test('qa-regression: la config ejecutable no va a la carpeta temporal compartida', () => {
  const src = readFileSync(new URL('../../marketing-web/scripts/qa-regression.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /join\(tmpdir\(\),\s*`harness-qa-regression-\$\{process\.pid\}/);
  assert.match(src, /flag:\s*'wx'/);
});
