import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../lib/validate.mjs';
import { COLUMNS, loadOwnPosts, parseOwnPosts, upsertOwnPosts } from '../lib/own.mjs';
import { scoreAll, scoreOwnPost, summarizeByGroup } from '../lib/own-score.mjs';
import { funnel, loadLeads, parseLeads, upsertLeads } from '../lib/attribution.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const load = (n) => JSON.parse(readFileSync(join(here, '..', 'schemas', `${n}.schema.json`), 'utf8'));
const bin = join(here, '..', 'bin', 'intel.mjs');
const tmp = () => mkdtempSync(join(tmpdir(), 'intel-own-'));

const HEAD = COLUMNS.join(',');
// platform,post_id,url,format,published_at,observed_at,followers,views,reach,likes,comments,shares,saves,follows,profile_visits,link_clicks,dms,avg_watch_sec,completion_pct,non_follower_pct,duration_sec,pillar,hook_type,hook_text
const row = (id, { views = 1000, reach = 900, shares = 20, saves = 30, follows = 5, dms = 3, clicks = 4, completion = 40, nonFollower = 30, published = '2026-11-01', observed = '2026-11-20', format = 'reel', platform = 'instagram', pillar = 'producto', hook = 'pregunta' } = {}) =>
  `${platform},${id},,${format},${published},${observed},5000,${views},${reach},50,5,${shares},${saves},${follows},40,${clicks},${dms},,${completion},${nonFollower},30,${pillar},${hook},`;
const csv = (...rows) => `${HEAD}\n${rows.join('\n')}\n`;
const account = () => parseOwnPosts(csv(row('R1'), row('R2', { views: 1100 }), row('R3', { views: 900 }), row('R4', { views: 1050 }), row('R5', { views: 950 }), row('R6', { views: 1000 }))).posts;

test('importación: una fila válida cumple el esquema y las celdas vacías quedan como no disponibles', () => {
  const { posts, errors } = parseOwnPosts(csv(row('R1', { reach: '' })));
  assert.deepEqual(errors, []);
  assert.deepEqual(validate(load('own-post'), posts[0]), []);
  assert.equal(posts[0].id, 'instagram:R1');
  assert.equal(posts[0].metrics.reach.kind, 'no_disponible');
  assert.equal(posts[0].metrics.views.kind, 'real');
});

test('importación: rechaza filas inválidas con su número de fila y no estima nada', () => {
  const bad = csv(row('PA', { platform: 'youtube' }), row('PB', { completion: 140 }), row('PC', { observed: '2026-10-01' }), row('PD', { format: 'podcast' }), `instagram,,,reel,2026-11-01,2026-11-20,,10,,,,,,,,,,,,,,,,`);
  const { posts, errors } = parseOwnPosts(bad);
  assert.equal(posts.length, 0);
  assert.equal(errors.length, 5);
  assert.match(errors[0], /fila 2.*plataforma/);
  assert.match(errors[1], /fila 3.*completion_pct/);
  assert.match(errors[2], /fila 4.*anterior/);
  assert.match(errors[3], /fila 5.*formato/);
  assert.match(errors[4], /fila 6.*post_id/);
  assert.match(parseOwnPosts('platform,format\ninstagram,reel').errors[0], /faltan columnas/);
});

test('puntuación propia: una pieza 10 veces sobre su mediana es excepcional; una típica es normal, y es reproducible', () => {
  const history = account();
  const star = parseOwnPosts(csv(row('STAR', { views: 12000, reach: 10000, shares: 600, saves: 900, follows: 90, dms: 60, clicks: 80, completion: 75, nonFollower: 80 }))).posts[0];
  const a = scoreOwnPost(star, [...history, star]);
  assert.deepEqual(a, scoreOwnPost(star, [...history, star]));
  assert.equal(a.label, 'excepcional');
  assert.equal(a.confidence, 1);
  assert.deepEqual(a.missing, []);
  const typical = scoreOwnPost(history[0], history);
  assert.equal(typical.label, 'normal');
  assert.ok(typical.score >= 25 && typical.score <= 35, String(typical.score));
});

test('puntuación propia: con pocas piezas comparables o sin datos, baja la confianza o queda indeterminado', () => {
  const [a, b, c] = account();
  const few = scoreOwnPost(a, [a, b]);
  assert.equal(few.label, 'indeterminado');
  assert.equal(few.score, null);
  assert.ok(few.missing.some((m) => m.includes('comparables_menor_a_3')));
  const four = scoreOwnPost(a, [a, b, c, parseOwnPosts(csv(row('R9'))).posts[0]]);
  assert.ok(four.confidence <= 0.8, String(four.confidence));
  assert.ok(four.missing.includes('menos_de_5_piezas_comparables'));
});

test('puntuación propia: una pieza reciente (menos de 3 días) pierde confianza y se avisa', () => {
  const history = account();
  const young = parseOwnPosts(csv(row('NEW', { published: '2026-11-19', observed: '2026-11-20', views: 5000 }))).posts[0];
  const s = scoreOwnPost(young, [...history, young]);
  assert.ok(s.missing.some((m) => m.startsWith('pieza_inmadura')));
  assert.ok(s.confidence <= 0.6);
  assert.notEqual(s.label, 'excepcional');
});

test('puntuación propia: no mezcla formatos ni plataformas', () => {
  const history = account();
  const tk = parseOwnPosts(csv(row('T1', { platform: 'tiktok', format: 'video' }))).posts[0];
  const s = scoreOwnPost(tk, [...history, tk]);
  assert.equal(s.baseline.peers, 0);
  assert.equal(s.label, 'indeterminado');
});

test('resumen por grupo: con menos de 3 piezas dice que no alcanza para concluir', () => {
  const posts = parseOwnPosts(csv(row('R1'), row('R2'), row('R3'), row('R4'), row('R5'), row('R6', { pillar: 'humor', hook: 'historia' }))).posts;
  const out = summarizeByGroup(posts, scoreAll(posts));
  const humor = out.pilar.find((g) => g.grupo === 'humor');
  const producto = out.pilar.find((g) => g.grupo === 'producto');
  assert.equal(humor.alcanza, false);
  assert.equal(producto.alcanza, true);
});

const LEAD_HEAD = 'lead_ref,platform,channel,origin_post_id,origin_via,first_contact_at,first_response_at,qualified_at,offer_at,won_at,lost_at,lost_reason,amount,currency';
const leadCsv = (...rows) => `${LEAD_HEAD}\n${rows.join('\n')}\n`;

test('leads: valida el código opaco, el origen, el orden de etapas y rechaza datos personales', () => {
  const bad = leadCsv(
    'ana@correo.com,instagram,dm,,sin_origen,2026-11-02T10:00:00Z,,,,,,,,',
    'L1,instagram,dm,reel1,codigo,2026-11-02T10:00:00Z,,,,,,,,',
    'L2,instagram,dm,instagram:R1,codigo,2026-11-02T10:00:00Z,2026-11-02T09:00:00Z,,,,,,,',
    'L3,instagram,dm,,sin_origen,2026-11-02T10:00:00Z,,,,2026-11-03T10:00:00Z,2026-11-04T10:00:00Z,,,',
    'L4,instagram,dm,,sin_origen,2026-11-02T10:00:00Z,,,,,2026-11-04T10:00:00Z,"escribir al 11 5555 1234",,',
    'L5,instagram,dm,,sin_origen,2026-11-02T10:00:00Z,,,,,,,5000,ARS',
  );
  const { leads, errors } = parseLeads(bad);
  assert.equal(leads.length, 0);
  assert.equal(errors.length, 6);
  assert.match(errors[0], /código opaco/);
  assert.match(errors[1], /plataforma:id/);
  assert.match(errors[2], /anterior/);
  assert.match(errors[3], /ganada y perdida/);
  assert.match(errors[4], /correos ni teléfonos/);
  assert.match(errors[5], /ganada/);
});

const sample = () => parseLeads(leadCsv(
  'L1,whatsapp,dm,instagram:R1,codigo,2026-11-02T10:00:00Z,2026-11-02T10:10:00Z,2026-11-02T11:00:00Z,2026-11-03T10:00:00Z,2026-11-04T10:00:00Z,,,18000,ARS',
  'L2,instagram,dm,instagram:R1,utm,2026-11-03T10:00:00Z,2026-11-03T10:30:00Z,,,,2026-11-05T10:00:00Z,sin respuesta,,',
  'L3,instagram,comentario,instagram:R2,pregunta,2026-11-04T10:00:00Z,2026-11-04T12:00:00Z,,,2026-11-06T10:00:00Z,,,45,USD',
  'L4,tiktok,dm,,sin_origen,2026-11-05T10:00:00Z,,,,,,,,',
  'L5,instagram,dm,instagram:R3,inferido,2026-11-05T10:00:00Z,2026-11-05T10:20:00Z,,,,,,,',
)).leads;

test('embudo: cuenta etapas, separa monedas, rotula el origen y avisa muestra chica e inferencias', () => {
  const leads = sample();
  assert.equal(leads.length, 5);
  leads.forEach((l) => assert.deepEqual(validate(load('attribution-lead'), l), []));
  const posts = account();
  const f = funnel(leads, posts);
  assert.equal(f.conversaciones, 5);
  assert.equal(f.respondidas, 4);
  assert.equal(f.ganadas, 2);
  assert.equal(f.perdidas, 1);
  assert.equal(f.abiertas, 2);
  assert.deepEqual(f.ingresosGanados, { ARS: 18000, USD: 45 });
  assert.equal(f.origenConfirmadoPct, 40);
  assert.equal(f.porOrigen.codigo.ganadas, 1);
  assert.equal(f.medianaPrimeraRespuestaMin, 25);
  const r1 = f.porPieza.find((p) => p.pieza === 'instagram:R1');
  assert.equal(r1.conversaciones, 2);
  assert.equal(r1.confirmadas, 2);
  assert.equal(r1.formato, 'reel');
  assert.equal(r1.conversacionesPor1000Vistas, 2);
  assert.ok(f.avisos.some((a) => a.includes('menos de 10')));
  assert.ok(f.avisos.some((a) => a.includes('inferido')));
  assert.ok(f.avisos.some((a) => a.includes('origen confirmado')));
  assert.equal(funnel(leads, posts, { since: '2026-11-04' }).conversaciones, 3);
});

test('almacenamiento: guarda por cliente en rutas fuera de git, reemplaza por id y rechaza clientes inválidos', () => {
  const root = tmp();
  try {
    assert.deepEqual(upsertOwnPosts(root, 'acme', account()), { added: 6, updated: 0, total: 6 });
    assert.equal(upsertOwnPosts(root, 'acme', account().slice(0, 2)).updated, 2);
    assert.equal(loadOwnPosts(root, 'acme').length, 6);
    assert.deepEqual(loadOwnPosts(root, 'otro'), []);
    assert.ok(existsSync(join(root, 'tenants', 'acme', 'intel', 'own', 'posts.jsonl')));
    upsertLeads(root, 'acme', sample());
    assert.ok(existsSync(join(root, 'tenants', 'acme', 'leads', 'attribution.jsonl')));
    assert.equal(loadLeads(root, 'acme').length, 5);
    assert.throws(() => upsertOwnPosts(root, '../x', account()), /inválido/);
    assert.throws(() => upsertLeads(root, 'A B', sample()), /inválido/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('línea de comandos: importa, puntúa y arma el embudo de un cliente', () => {
  const root = tmp();
  try {
    writeFileSync(join(root, 'own.csv'), csv(row('R1'), row('R2'), row('R3'), row('R4'), row('R5'), row('R6')));
    writeFileSync(join(root, 'leads.csv'), leadCsv('L1,instagram,dm,instagram:R1,codigo,2026-11-02T10:00:00Z,2026-11-02T10:10:00Z,,,,,,,'));
    const run = (...args) => spawnSync(process.execPath, [bin, ...args, '--root', root], { encoding: 'utf8' });
    const imp = run('own-import', join(root, 'own.csv'), '--tenant', 'acme');
    assert.equal(imp.status, 0, imp.stderr);
    assert.equal(JSON.parse(imp.stdout).added, 6);
    const rankOut = JSON.parse(run('own-rank', '--tenant', 'acme', '--top', '3').stdout);
    assert.equal(rankOut.length, 3);
    assert.ok('puntuacion' in rankOut[0] && 'faltan' in rankOut[0]);
    assert.equal(JSON.parse(run('own-summary', '--tenant', 'acme').stdout).piezas, 6);
    assert.equal(JSON.parse(run('leads-import', join(root, 'leads.csv'), '--tenant', 'acme').stdout).added, 1);
    assert.equal(JSON.parse(run('funnel', '--tenant', 'acme').stdout).conversaciones, 1);
    assert.notEqual(run('own-rank').status, 0);
    assert.match(run('own-rank').stderr, /--tenant/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
