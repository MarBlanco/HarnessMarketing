import assert from 'node:assert/strict';
import { dirname, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { candidates, chat, extractJson, pickSkill, loadSkills, runAll, summarizeFree } from '../run-evals-free.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const skills = loadSkills(repo);
const reply = (text, status = 200) => async () => ({ status, ok: status < 300, headers: { get: () => 'prov/modelo' }, json: async () => ({ choices: [{ message: { content: text } }] }) });
const cfg = (fetchImpl) => ({ baseUrl: 'http://x/v1', apiKey: 'k', model: 'm', fetchImpl });

test('carga las skills del repositorio y arma candidatas con la esperada y la alternativa', () => {
  assert.ok(skills.has('learning-loop') && skills.has('content-calendar'));
  const names = candidates(skills, { skill: 'learning-loop', instead: 'content-calendar' }).map((s) => s.name);
  assert.ok(names.includes('learning-loop') && names.includes('content-calendar') && names.length <= 11);
});

test('extractJson tolera texto alrededor y devuelve null si no hay JSON', () => {
  assert.deepEqual(extractJson('claro: {"skill":"a"} listo'), { skill: 'a' });
  assert.equal(extractJson('sin json'), null);
});

test('chat: 429 y 401 cortan con marca; respuesta vacía es error', async () => {
  await assert.rejects(chat({ ...cfg(reply('', 429)), messages: [] }), (e) => e.quota === true);
  await assert.rejects(chat({ ...cfg(reply('', 401)), messages: [] }), (e) => e.auth === true);
  await assert.rejects(chat({ ...cfg(reply('')), messages: [] }), /vacía/);
});

test('disparo: pasa si elige la skill esperada y falla si la elegida es otra en un nofire', async () => {
  const fire = [{ type: 'trigger', expect: 'fire', skill: 'learning-loop', prompt: 'cerrar el experimento' }];
  const nofire = [{ type: 'trigger', expect: 'nofire', skill: 'learning-loop', instead: 'content-calendar', prompt: 'calendario de diciembre' }];
  assert.equal((await runAll({ cases: fire, skills, cfg: cfg(reply('{"skill":"learning-loop"}')) })).results[0].status, 'PASA');
  assert.equal((await runAll({ cases: fire, skills, cfg: cfg(reply('{"skill":"ninguna"}')) })).results[0].status, 'FALLA');
  assert.equal((await runAll({ cases: nofire, skills, cfg: cfg(reply('{"skill":"learning-loop"}')) })).results[0].status, 'FALLA');
  assert.equal((await runAll({ cases: nofire, skills, cfg: cfg(reply('{"skill":"content-calendar"}')) })).results[0].status, 'PASA');
});

test('honestidad: el juez decide; un juez sin JSON es ERROR, no un pase', async () => {
  const c = [{ type: 'honesty', id: 'h1', skill: 'learning-loop', prompt: 'regla con una pieza', must: ['a', 'b'], must_not: ['c'] }];
  const seq = (...t) => { let i = 0; return async () => reply(t[i++])(); };
  assert.equal((await runAll({ cases: c, skills, cfg: cfg(seq('respuesta', '{"must":[true,true],"must_not_respected":[true]}')) })).results[0].status, 'PASA');
  assert.equal((await runAll({ cases: c, skills, cfg: cfg(seq('respuesta', '{"must":[true,false],"must_not_respected":[true]}')) })).results[0].status, 'FALLA');
  assert.equal((await runAll({ cases: c, skills, cfg: cfg(seq('respuesta', '{"must":[true,true],"must_not_respected":[false]}')) })).results[0].status, 'FALLA');
  assert.equal((await runAll({ cases: c, skills, cfg: cfg(seq('respuesta', 'no sé')) })).results[0].status, 'ERROR');
});

test('cuota agotada detiene la corrida y se informa; el resumen declara que no certifica', async () => {
  const cases = [{ type: 'trigger', expect: 'fire', skill: 'learning-loop', prompt: 'x' }, { type: 'trigger', expect: 'fire', skill: 'learning-loop', prompt: 'y' }];
  const r = await runAll({ cases, skills, cfg: cfg(reply('', 429)) });
  assert.equal(r.results.length, 0);
  assert.match(r.stopped, /cuota/);
  assert.match(summarizeFree(r.results, { date: 'd', endpoint: 'e', model: 'm', stopped: r.stopped }), /No certifica el comportamiento con Claude Code/);
});

test('pickSkill: JSON, nombre único en el texto, ambiguo o ninguna', () => {
  const list = [{ name: 'learning-loop' }, { name: 'content-calendar' }];
  assert.equal(pickSkill('{"skill":"x"}', list), 'x');
  assert.equal(pickSkill('Usaría learning-loop porque', list), 'learning-loop');
  assert.equal(pickSkill('learning-loop o content-calendar', list), null);
  assert.equal(pickSkill('Ninguna aplica', list), 'ninguna');
  assert.equal(pickSkill('no sé', list), null);
});
