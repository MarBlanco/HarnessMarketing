import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { approveRule, attachPost, createExperiment, evaluateExperiment, learningReport, loadLedger } from '../lib/learning.mjs';
import { COLUMNS, parseOwnPosts } from '../lib/own.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const bin = join(here, '..', 'bin', 'intel.mjs');
const H = COLUMNS.join(',');
// strong/weak mueven todos los componentes de la puntuación (retención, audiencia nueva e interacción), no solo el alcance
const row = (id, views, extra = {}) => `instagram,${id},,reel,${extra.published ?? '2026-11-01'},${extra.observed ?? '2026-11-20'},5000,${views},${views},50,5,${extra.sh ?? Math.round(views / 50)},${extra.sv ?? Math.round(views / 33)},5,40,4,3,,${extra.completion ?? 40},${extra.nf ?? 30},30,producto,pregunta,`;
const strong = { sh: 400, sv: 600, completion: 90, nf: 85 };
const weak = { sh: 0, sv: 0, completion: 4, nf: 3 };
const posts = (...r) => parseOwnPosts(`${H}\n${r.join('\n')}\n`).posts;
const BASE = [['B1', 1000], ['B2', 1100], ['B3', 900], ['B4', 1050], ['B5', 950], ['B6', 1000]].map(([i, v]) => row(i, v));
const input = (o = {}) => ({ statement: 'Un gancho con pregunta en los primeros 3 segundos mejora el alcance', sourceType: 'audiencia', sourceRef: 'audience-report: precio', evidence: '12 mensajes preguntan el precio', variable: 'gancho', value: 'pregunta', control: 'gancho afirmativo de los últimos 6 reels', ...o });

test('hipótesis: exige fuente, evidencia, una variable y un control; no acepta una corazonada', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-learn-'));
  const bad = createExperiment(root, 'demo', { statement: 'va a funcionar', sourceType: 'intuicion', variable: 'todo' });
  assert.equal(bad.errors.length, 6);
  assert.deepEqual(loadLedger(root, 'demo'), []);
  const ok = createExperiment(root, 'demo', input());
  assert.equal(ok.experiment.id, 'E-0001');
  assert.equal(ok.experiment.stage, 'planificado');
  assert.equal(createExperiment(root, 'demo', input()).experiment.id, 'E-0002');
  assert.throws(() => createExperiment(root, '../x', input()), /inválido/);
  rmSync(root, { recursive: true, force: true });
});

test('piezas: formato plataforma:id, sin repetir ni compartir entre experimentos; la etapa refleja si ya hay medición', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-learn-'));
  createExperiment(root, 'demo', input());
  createExperiment(root, 'demo', input({ variable: 'formato', value: 'carrusel' }));
  const own = posts(...BASE, row('T1', 4000, strong));
  assert.match(attachPost(root, 'demo', 'E-0001', 'T1', own).errors[0], /plataforma:id/);
  assert.equal(attachPost(root, 'demo', 'E-0001', 'instagram:T1', own).experiment.stage, 'medido');
  assert.equal(attachPost(root, 'demo', 'E-0001', 'instagram:NOCARGADA', own).experiment.stage, 'medido');
  assert.match(attachPost(root, 'demo', 'E-0001', 'instagram:T1', own).errors[0], /ya está/);
  assert.match(attachPost(root, 'demo', 'E-0002', 'instagram:T1', own).errors[0], /otro experimento/);
  assert.match(attachPost(root, 'demo', 'E-0009', 'instagram:T1', own).errors[0], /no existe/);
  rmSync(root, { recursive: true, force: true });
});

test('resultado: con menos de 3 piezas concluyentes es inconcluso; con 3 por encima queda apoyada, y es correlación', () => {
  const own = posts(...BASE, row('T1', 5000, strong), row('T2', 6000, strong), row('T3', 5500, strong));
  const exp = (ids) => ({ id: 'E-1', hypothesis: { statement: 's', source: { type: 'audiencia', ref: 'r', evidence: 'e' } }, test: { variable: 'gancho', value: 'pregunta', control: 'c', minPieces: 3 }, postIds: ids, stage: 'medido' });
  const few = evaluateExperiment(exp(['instagram:T1', 'instagram:T2']), own);
  assert.equal(few.veredicto, 'inconcluso');
  assert.match(few.motivo, /hay 2/);
  const full = evaluateExperiment(exp(['instagram:T1', 'instagram:T2', 'instagram:T3']), own);
  assert.equal(full.veredicto, 'apoyada');
  assert.equal(full.porEncima, 3);
  assert.match(full.motivo, /no prueba causa/);
  const unmeasured = evaluateExperiment(exp(['instagram:T1', 'instagram:X1', 'instagram:X2']), own);
  assert.equal(unmeasured.veredicto, 'inconcluso');
  assert.equal(unmeasured.piezas[1].lado, 'sin_medir');
});

test('resultado: tres piezas por debajo refutan; mezcladas no muestran diferencia clara', () => {
  const own = posts(...BASE, row('L1', 100, weak), row('L2', 90, weak), row('L3', 110, weak), row('M1', 1000), row('H1', 6000, strong));
  const exp = (ids) => ({ id: 'E-1', hypothesis: { statement: 's', source: { type: 'audiencia', ref: 'r', evidence: 'e' } }, test: { variable: 'gancho', value: null, control: 'c', minPieces: 3 }, postIds: ids, stage: 'medido' });
  assert.equal(evaluateExperiment(exp(['instagram:L1', 'instagram:L2', 'instagram:L3']), own).veredicto, 'refutada');
  assert.equal(evaluateExperiment(exp(['instagram:L1', 'instagram:M1', 'instagram:H1']), own).veredicto, 'sin_diferencia_clara');
});

test('reglas: solo una hipótesis apoyada se aprueba, solo una persona la aprueba y el informe lo distingue', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-learn-'));
  const own = posts(...BASE, row('T1', 5000, strong), row('T2', 6000, strong), row('T3', 5500, strong), row('U1', 1000));
  createExperiment(root, 'demo', input());
  for (const id of ['T1', 'T2', 'T3']) attachPost(root, 'demo', 'E-0001', `instagram:${id}`, own);
  createExperiment(root, 'demo', input({ variable: 'horario', value: 'noche' }));
  attachPost(root, 'demo', 'E-0002', 'instagram:U1', own);
  let rep = learningReport(loadLedger(root, 'demo'), own);
  assert.equal(rep.resumen.apoyadas, 1);
  assert.equal(rep.resumen.inconclusos, 1);
  assert.equal(rep.reglas.length, 1);
  assert.match(rep.reglas[0].estado, /requiere aprobación humana/);
  assert.match(approveRule(root, 'demo', 'E-0002', 'Ana', own).errors[0], /solo se aprueba/);
  assert.match(approveRule(root, 'demo', 'E-0001', '', own).errors[0], /quién aprueba/);
  assert.equal(approveRule(root, 'demo', 'E-0001', 'Ana', own).experiment.approval.by, 'Ana');
  rep = learningReport(loadLedger(root, 'demo'), own);
  assert.match(rep.reglas[0].estado, /aprobada por una persona/);
  assert.match(rep.reglas[0].regla, /gancho: pregunta/);
  assert.match(rep.avisos.join(' '), /no están calibrados/);
  rmSync(root, { recursive: true, force: true });
});

test('CLI: ciclo completo con learning-add, attach, report y approve', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-learncli-'));
  const csv = join(root, 'p.csv');
  writeFileSync(csv, `${H}\n${[...BASE, row('T1', 5000, strong), row('T2', 6000, strong), row('T3', 5500, strong)].join('\n')}\n`);
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  assert.equal(run('own-import', csv).status, 0);
  assert.equal(run('learning-add', '--statement', 'Un gancho con pregunta mejora el alcance', '--source-type', 'audiencia', '--source-ref', 'informe de audiencia', '--evidence', '12 mensajes preguntan el precio', '--variable', 'gancho', '--control', 'gancho afirmativo').status, 0);
  assert.equal(run('learning-add', '--statement', 'corto').status, 1);
  for (const p of ['T1', 'T2', 'T3']) assert.equal(run('learning-attach', 'E-0001', '--post', `instagram:${p}`).status, 0);
  assert.equal(JSON.parse(run('learning-report').stdout).resumen.apoyadas, 1);
  assert.equal(run('learning-approve', 'E-0001').status, 1);
  assert.equal(run('learning-approve', 'E-0001', '--by', 'Ana').status, 0);
  rmSync(root, { recursive: true, force: true });
});
