import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../lib/validate.mjs';
import { rank, scoreVideo } from '../lib/score.mjs';
import { detectTrend } from '../lib/trends.mjs';
import { noDisponible, real } from '../lib/model.mjs';

const schemas = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'schemas');
const load = (n) => JSON.parse(readFileSync(join(schemas, `${n}.schema.json`), 'utf8'));
const NOW = new Date('2026-12-06T00:00:00Z');

const mk = (id, { views = 1000, likes = 50, comments = 5, subs = 10000, days = 5, channel = 'c1', hashtags = [] } = {}) => ({
  id: `youtube:${id}`, platform: 'youtube', platformVideoId: id, url: `https://www.youtube.com/watch?v=${id}`,
  channel: { id: channel, subscribers: subs === null ? noDisponible() : real(subs) },
  publishedAt: new Date(NOW.getTime() - days * 86400000).toISOString(), hashtags, title: `video ${id}`,
  metrics: { views: views === null ? noDisponible() : real(views), likes: likes === null ? noDisponible() : real(likes), comments: comments === null ? noDisponible() : real(comments) },
  source: { adapter: 'youtube', method: 'api', extractedAt: NOW.toISOString() }, retention: { expiresAt: null },
});
const cohort = [mk('p1', { views: 1000 }), mk('p2', { views: 1200 }), mk('p3', { views: 900 }), mk('p4', { views: 1100 })];
const baseline = { type: 'canal', sampleSize: 20, medianViews: 1000 };

test('puntuación: un video 10 veces sobre la mediana de su canal puntúa alto, reproducible y válido contra el esquema', () => {
  const v = mk('star', { views: 50000, likes: 4000, comments: 400, subs: 8000, days: 2 });
  const a = scoreVideo(v, { baseline, cohort, now: NOW });
  const b = scoreVideo(v, { baseline, cohort, now: NOW });
  assert.deepEqual(a, b);
  assert.deepEqual(validate(load('viral-score'), a), []);
  assert.equal(a.label, 'excepcional');
  assert.ok(a.score >= 70 && a.confidence === 1);
  assert.deepEqual(a.missing, []);
});

test('puntuación: un video típico del canal puntúa bajo', () => {
  const a = scoreVideo(mk('tipico', { views: 1000, likes: 50, comments: 5, subs: 100000 }), { baseline, cohort, now: NOW });
  assert.ok(a.score < 45, String(a.score));
  assert.notEqual(a.label, 'excepcional');
});

test('datos faltantes: bajan la confianza, se listan y nunca se rellenan', () => {
  const v = mk('sinlikes', { views: 50000, likes: null, comments: null, subs: null });
  const a = scoreVideo(v, { baseline, cohort, now: NOW });
  assert.ok(a.confidence < 1);
  assert.ok(a.missing.includes('interaccion:faltan_me_gusta_o_comentarios'));
  assert.ok(a.missing.includes('frente_a_la_audiencia:suscriptores_no_disponibles'));
  assert.equal(a.components.some((c) => c.name === 'interaccion'), false);
  assert.deepEqual(validate(load('viral-score'), a), []);
});

test('sin línea base ni cohorte (datos manuales): indeterminado, no una puntuación inventada', () => {
  const v = mk('manual', { views: 9999999, likes: null, comments: null, subs: null });
  const a = scoreVideo(v, { now: NOW });
  assert.equal(a.score, null);
  assert.equal(a.label, 'indeterminado');
  assert.equal(a.confidence, 0);
  assert.ok(a.missing.includes('frente_al_canal:sin_linea_base_del_canal'));
  assert.deepEqual(validate(load('viral-score'), a), []);
});

test('sin vistas: no hay puntuación aunque haya otros datos', () => {
  const a = scoreVideo(mk('sinvistas', { views: null }), { baseline, cohort, now: NOW });
  assert.equal(a.score, null);
  assert.equal(a.label, 'indeterminado');
});

test('línea base chica baja la confianza y lo declara', () => {
  const v = mk('chica', { views: 50000, likes: null, comments: null, subs: null });
  const small = scoreVideo(v, { baseline: { type: 'canal', sampleSize: 3, medianViews: 1000 }, cohort: [], now: NOW });
  const big = scoreVideo(v, { baseline, cohort: [], now: NOW });
  assert.ok(small.confidence < big.confidence);
  assert.ok(small.missing.includes('linea_base_menor_a_5_videos'));
});

test('ranking: ordena por puntuación, deja los indeterminados al final', () => {
  const s = [scoreVideo(mk('x', { views: 1000 }), { baseline, cohort, now: NOW }), scoreVideo(mk('y', { views: 90000 }), { baseline, cohort, now: NOW }), scoreVideo(mk('z', { views: null }), { now: NOW })];
  assert.deepEqual(rank(s).map((r) => r.videoId), ['youtube:y', 'youtube:x', 'youtube:z']);
});

const batch = (day, n, channels) => ({ extractedAt: new Date(NOW.getTime() + day * 86400000).toISOString(), items: Array.from({ length: n }, (_, i) => mk(`t${day}-${i}`, { days: 3 - day, channel: `canal${i % channels}`, hashtags: ['mateargentino'] })) });

test('tendencias: una sola extracción es preliminar; con crecimiento, videos y canales suficientes es verificada', () => {
  const args = { term: '#mateArgentino', platform: 'youtube', niche: 'regalos', region: 'AR' };
  const one = detectTrend({ ...args, batches: [batch(0, 6, 4)] });
  assert.equal(one.status, 'preliminar');
  assert.match(one.reason, /extracción/);
  const two = detectTrend({ ...args, batches: [batch(0, 5, 3), batch(1, 7, 4)] });
  assert.equal(two.status, 'verificada');
  assert.deepEqual(validate(load('trend-signal'), two), []);
  const flat = detectTrend({ ...args, batches: [batch(0, 7, 4), batch(1, 7, 4)] });
  assert.equal(flat.status, 'preliminar');
  assert.match(flat.reason, /sin crecimiento/);
  const oneChannel = detectTrend({ ...args, batches: [batch(0, 5, 1), batch(1, 8, 1)] });
  assert.equal(oneChannel.status, 'preliminar');
  assert.match(oneChannel.reason, /canales distintos/);
});

test('esquemas de análisis y oportunidad: la inferencia no puede pasar por observación y todo exige revisión humana', () => {
  const analysis = { videoId: 'youtube:x', analyzedAt: NOW.toISOString(), inputs: { transcript: true, comments: 12 }, observations: [{ layer: 'gancho', text: 'Abre con una pregunta', evidence: { type: 'transcripcion', ref: '00:00-00:03' }, kind: 'observado' }], hypotheses: [{ text: 'La pregunta genera curiosidad', confidence: 'baja', kind: 'inferencia_ia' }], limits: ['no se vio el video'] };
  const s = load('analysis');
  assert.deepEqual(validate(s, analysis), []);
  const noEvidence = structuredClone(analysis);
  delete noEvidence.observations[0].evidence;
  assert.ok(validate(s, noEvidence).length > 0);
  const disguised = structuredClone(analysis);
  disguised.hypotheses[0].kind = 'observado';
  assert.ok(validate(s, disguised).length > 0);
  const opp = { id: 'o1', tenant: 'tienda-regalos', basedOn: ['youtube:x'], idea: 'idea', adaptation: 'propia', originality: { changes: ['otro ángulo'], similarityRisk: 'baja', m8: 'pendiente' }, status: 'idea', requiresHumanReview: true };
  const os = load('opportunity');
  assert.deepEqual(validate(os, opp), []);
  assert.ok(validate(os, { ...opp, requiresHumanReview: false }).length > 0);
  assert.ok(validate(os, { ...opp, originality: { ...opp.originality, changes: [] } }).length > 0);
  assert.ok(validate(os, { ...opp, tenant: '../x' }).length > 0);
});

test('los perfiles de ejemplo (ficticios) cumplen el esquema de perfil de inteligencia', () => {
  const dir = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'examples');
  const files = readdirSync(dir).filter((f) => f.startsWith('intel-profile.'));
  assert.ok(files.length >= 2);
  for (const f of files) assert.deepEqual(validate(load('intel-profile'), JSON.parse(readFileSync(join(dir, f), 'utf8'))), [], f);
  assert.ok(validate(load('intel-profile'), { tenant: 'x', niche: 'n', platforms: ['myspace'], regions: ['ar'], languages: ['es'] }).length > 0);
});
