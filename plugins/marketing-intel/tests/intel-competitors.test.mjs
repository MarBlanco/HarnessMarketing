import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { COLUMNS, competitorReport, loadObservations, parseObservations, upsertObservations } from '../lib/competitors.mjs';
import { parseOwnPosts, COLUMNS as OWN } from '../lib/own.mjs';
import { validate } from '../lib/validate.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, '..', 'schemas', 'competitor-observation.schema.json'), 'utf8'));
const bin = join(here, '..', 'bin', 'intel.mjs');
const H = COLUMNS.join(',');
// competitor,platform,post_url,date,format,topic,hook_type,offer,price_hint,cta_type,public_views,public_likes,public_comments,note,observed_at
const row = (c, o = {}) => `${c},${o.platform ?? 'instagram'},${o.url ?? ''},${o.date ?? '2026-11-10'},${o.format ?? 'reel'},${o.topic ?? 'regalos corporativos'},${o.hook ?? ''},${o.offer ?? ''},${o.price ?? ''},${o.cta ?? 'ninguno'},${o.views ?? ''},,,${o.note ?? ''},${o.obs ?? '2026-11-24'}`;
const csv = (...r) => `${H}\n${r.join('\n')}\n`;

test('observaciones: una fila válida cumple el esquema; los conteos vacíos son nulos, no cero', () => {
  const { observations, errors } = parseObservations(csv(row('Taller Uno', { views: '18.400', offer: 'envío gratis', cta: 'escribir', url: 'https://www.instagram.com/reel/AAA111/' })));
  assert.deepEqual(errors, []);
  assert.deepEqual(validate(schema, observations[0]), []);
  assert.equal(observations[0].publicCounts.views, 18400);
  assert.equal(observations[0].publicCounts.likes, null);
  assert.equal(observations[0].topic, 'regalos corporativos');
});

test('observaciones: rechaza con número de fila lo que no es público, no está fechado o no es de estas plataformas', () => {
  const bad = parseObservations(csv(
    row('A', { platform: 'youtube' }), row('B', { format: 'podcast' }), row('C', { cta: 'rezar' }), row('D', { obs: '2026-11-01' }), row('E', { url: 'https://example.com/x' }), row('F', { topic: '' }), row('', {}), row('G', { views: '-3' }),
  ));
  assert.equal(bad.observations.length, 0);
  assert.equal(bad.errors.length, 8);
  assert.match(bad.errors[0], /fila 2.*platform/);
  assert.match(bad.errors[3], /fila 5.*observed_at es anterior/);
  assert.match(parseObservations('a,b\n1,2\n').errors[0], /faltan columnas/);
});

test('almacenamiento: reemplaza la misma observación y aísla por cliente', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-comp-'));
  const { observations } = parseObservations(csv(row('Taller Uno', { url: 'https://www.instagram.com/reel/AAA111/' })));
  assert.deepEqual(upsertObservations(root, 'demo', observations), { added: 1, updated: 0, total: 1 });
  assert.equal(upsertObservations(root, 'demo', observations).updated, 1);
  assert.equal(loadObservations(root, 'otro').length, 0);
  assert.throws(() => loadObservations(root, '../x'), /inválido/);
  rmSync(root, { recursive: true, force: true });
});

test('informe: cadencia, formatos y brechas frente a los pilares propios, con avisos de muestra', () => {
  const obs = parseObservations(csv(
    row('Taller Uno', { date: '2026-11-01', topic: 'regalos corporativos', views: '1000', url: 'https://www.instagram.com/reel/A1/' }),
    row('Taller Uno', { date: '2026-11-08', topic: 'regalos corporativos', views: '2000', url: 'https://www.instagram.com/reel/A2/' }),
    row('Taller Uno', { date: '2026-11-15', topic: 'proceso', format: 'video', platform: 'tiktok', views: '3000', url: 'https://www.tiktok.com/@u/video/1' }),
    row('Taller Dos', { date: '2026-11-03', topic: 'regalos corporativos', url: 'https://www.instagram.com/reel/B1/' }),
    row('Taller Dos', { date: '2026-11-10', topic: 'Packaging', format: 'carrusel', url: 'https://www.instagram.com/p/B2/' }),
  )).observations;
  const own = parseOwnPosts(`${OWN.join(',')}\ninstagram,R1,,reel,2026-11-01,2026-11-20,5000,1000,900,50,5,20,30,5,40,4,3,,40,30,30,producto,pregunta,\n`).posts;
  const r = competitorReport(obs, own);
  assert.equal(r.observaciones, 5);
  const uno = r.competidores.find((c) => c.clave === 'taller-uno');
  assert.equal(uno.observaciones, 3);
  assert.equal(uno.medianaVistasPublicas, 2000);
  assert.equal(uno.orientativo, true);
  assert.equal(uno.formatos[0].valor, 'reel');
  assert.deepEqual(r.brechas.temasQueElClienteNoCubre.map((b) => b.tema), ['regalos corporativos']);
  assert.deepEqual(r.brechas.pilaresSinCompetencia.map((b) => b.tema), ['producto']);
  assert.ok(r.oportunidades.every((o) => o.estado === 'hipotesis' && o.requiereRevisionHumana));
  assert.match(r.avisos.join(' '), /no es representativa/);
  assert.match(r.avisos.join(' '), /salud del negocio/);
  assert.match(competitorReport(obs, []).avisos.join(' '), /no hay piezas propias/);
});

test('CLI: competitors-import y competitors-report', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-compcli-'));
  const f = join(root, 'o.csv');
  writeFileSync(f, csv(row('Taller Uno', { url: 'https://www.instagram.com/reel/AAA111/' }), row('Taller Uno', { date: '2026-11-12', url: 'https://www.instagram.com/reel/AAA222/' })));
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  assert.equal(JSON.parse(run('competitors-import', f).stdout).added, 2);
  const rep = JSON.parse(run('competitors-report').stdout);
  assert.equal(rep.competidores[0].observaciones, 2);
  assert.equal(JSON.parse(run('competitors-report', '--platform', 'tiktok').stdout).observaciones, 0);
  rmSync(root, { recursive: true, force: true });
});
