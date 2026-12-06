import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildCase, generate } from '../gen-plugin-evals.mjs';
import { summarize } from '../run-evals.mjs';

const KEYS = new Set(['name', 'description', 'expected_outcome', 'tags', 'plugins', 'runs', 'model', 'max_turns', 'timeout_seconds', 'allowed_tools', 'disallowed_tools', 'append_system_prompt', 'env', 'schema_version']);

test('el generador escribe un caso por entrada de cases.json con prompt, un grader y solo claves válidas', () => {
  const out = mkdtempSync(join(tmpdir(), 'mh-evals-'));
  const total = Object.values(generate({ out })).reduce((a, b) => a + b, 0);
  const total76 = JSON.parse(readFileSync(new URL('../../evals/cases.json', import.meta.url), 'utf8')).cases.length;
  assert.equal(total, total76);
  const dirs = readdirSync(join(out, 'plugins', 'evals'));
  assert.equal(new Set(dirs).size, dirs.length);
  for (const d of dirs) {
    const p = readFileSync(join(out, 'plugins', 'evals', d, 'prompt.md'), 'utf8');
    for (const line of p.split('---')[1].split('\n').filter((l) => /^[a-z_]+:/.test(l))) assert.ok(KEYS.has(line.split(':')[0]), `${d}: clave ${line.split(':')[0]}`);
    assert.ok(readdirSync(join(out, 'plugins', 'evals', d, 'graders')).length >= 1, d);
  }
  rmSync(out, { recursive: true, force: true });
});

test('disparo: fire usa tool_used Skill; nofire usa regex not_contains sobre la traza; honestidad usa llm', () => {
  const fire = buildCase({ type: 'trigger', expect: 'fire', skill: 'x-y', prompt: 'p' }, 0);
  assert.match(fire.graders.dispara, /type: tool_used/);
  assert.ok(new RegExp(fire.graders.dispara.match(/input_match: '(.*)'/)[1].replace(/''/g, "'")).test('"skill":"marketing-social:x-y"'));
  const no = buildCase({ type: 'trigger', expect: 'nofire', skill: 'x-y', prompt: 'p' }, 1);
  assert.match(no.graders['no-dispara'], /match: not_contains/);
  const re = new RegExp(no.graders['no-dispara'].match(/pattern: '(.*)'/)[1].replace(/''/g, "'"));
  assert.ok(re.test('{"skill":"x-y"}'));
  assert.ok(re.test(String.raw`{\"skill\":\"marketing-social:x-y\"}`));
  assert.ok(!re.test('{"skill":"otra"}'));
  const h = buildCase({ type: 'honesty', id: 'a', skill: 's', prompt: 'p', must: ['m'], must_not: ['n'] }, 2);
  assert.match(h.graders.criterio, /type: llm/);
  assert.match(h.graders.criterio, /- m/);
});

test('cada caso carga el plugin de su skill y marketing-core, dentro de plugins/', () => {
  const b = buildCase({ type: 'trigger', expect: 'fire', skill: 's', prompt: 'p', plugin: 'marketing-intel' }, 0);
  assert.match(b.prompt, /\.\.\/\.\.\/marketing-intel/);
  assert.match(b.prompt, /\.\.\/\.\.\/marketing-core/);
});

test('summarize: calcula casos por debajo de 1 y conserva el error', () => {
  const s = summarize({ aggregates: { casesTotal: 2, casesPassed: 1, overallScore: 0.5 }, costUsd: 1.2, cases: [{ name: 'a', aggregates: { score: 1 }, arms: { with: [] } }, { name: 'b', aggregates: { score: 0 }, arms: { with: [{ error: 'x' }] } }] });
  assert.equal(s.failed.length, 1);
  assert.match(s.markdown, /\| b \| 0 \| — \| x \|/);
  assert.ok(existsSync(new URL('../run-evals.mjs', import.meta.url)));
});
