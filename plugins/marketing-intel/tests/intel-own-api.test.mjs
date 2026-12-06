import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../lib/validate.mjs';
import { readFileSync } from 'node:fs';
import { insightValue, importInstagram, importTikTok, remapHeader } from '../lib/own-import-api.mjs';
import { parseOwnPosts } from '../lib/own.mjs';
import { comparePeriods, scoreAll } from '../lib/own-score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, '..', 'schemas', 'own-post.schema.json'), 'utf8'));
const bin = join(here, '..', 'bin', 'intel.mjs');
const ins = (o) => ({ data: Object.entries(o).map(([name, value]) => ({ name, values: [{ value }] })) });
const igItem = (id, v = {}) => ({ id, permalink: `https://www.instagram.com/reel/${id}/`, timestamp: '2026-11-01T12:00:00+0000', media_product_type: 'REELS', followers: 5000, insights: ins({ views: 1000, reach: 900, likes: 50, comments: 5, shares: 20, saved: 30, follows: 5, profile_visits: 40, ig_reels_avg_watch_time: 6500, ...v }) });

test('Instagram: mapea las métricas verificadas, cumple el esquema y rotula el origen como archivo de la API', () => {
  const { posts, errors } = importInstagram([igItem('IGAAA1')], { observedAt: '2026-11-20', watchUnit: 'ms' });
  assert.deepEqual(errors, []);
  const p = posts[0];
  assert.deepEqual(validate(schema, p), []);
  assert.equal(p.format, 'reel');
  assert.equal(p.metrics.saves.value, 30);
  assert.equal(p.metrics.avgWatchSec.value, 6.5);
  assert.equal(p.metrics.completionPct.kind, 'no_disponible');
  assert.equal(p.metrics.linkClicks.kind, 'no_disponible');
  assert.equal(p.source.method, 'archivo de la API oficial');
});

test('Instagram: sin unidad el tiempo medio queda no disponible; sin fecha de lectura se rechaza; un hijo de álbum se rechaza', () => {
  const r = importInstagram([igItem('IGAAA2')], { observedAt: '2026-11-20' });
  assert.equal(r.posts[0].metrics.avgWatchSec.kind, 'no_disponible');
  assert.match(r.notes.join(' '), /watch-unit/);
  assert.match(importInstagram([igItem('IGAAA3')], {}).errors[0], /observed-at/);
  assert.match(importInstagram([{ ...igItem('IGAAA4'), parent_id: 'x' }], { observedAt: '2026-11-20' }).errors[0], /álbum/);
  assert.match(importInstagram([{ ...igItem('IGAAA5'), media_product_type: 'FEED' }], { observedAt: '2026-11-20' }).errors[0], /format/);
  assert.match(importInstagram([], { observedAt: '2026-11-20', watchUnit: 'min' }).errors[0], /ms o s/);
});

test('Instagram: un valor ausente queda no disponible y 0 se conserva como 0', () => {
  const r = importInstagram([igItem('IGAAA6', { saved: 0, reach: undefined })], { observedAt: '2026-11-20' });
  assert.equal(r.posts[0].metrics.saves.value, 0);
  assert.equal(r.posts[0].metrics.saves.kind, 'real');
  assert.equal(insightValue({ data: [{ name: 'x', total_value: { value: 3 } }] }, 'x'), 3);
  assert.equal(insightValue({ data: [] }, 'x'), null);
});

test('TikTok: mapea los campos verificados de la Display API; lo que no entrega queda no disponible', () => {
  const body = { data: { videos: [{ id: '7000000000000000009', create_time: 1762000000, duration: 21, view_count: 15200, like_count: 610, comment_count: 44, share_count: 70, share_url: 'https://www.tiktok.com/@u/video/7000000000000000009' }] } };
  const { posts, errors, notes } = importTikTok(body, { observedAt: '2026-11-20', followers: '2300' });
  assert.deepEqual(errors, []);
  assert.deepEqual(validate(schema, posts[0]), []);
  assert.equal(posts[0].metrics.views.value, 15200);
  assert.equal(posts[0].metrics.saves.kind, 'no_disponible');
  assert.equal(posts[0].metrics.reach.kind, 'no_disponible');
  assert.equal(posts[0].publishedAt, '2025-11-01T12:26:40.000Z');
  assert.match(notes[0], /Display API/);
  assert.equal(importTikTok([body.data.videos[0]], { observedAt: '2026-11-20' }).posts.length, 1);
});

test('CSV con columnas del panel: --map renombra encabezados sin asumir ningún formato', () => {
  const text = 'Plataforma,post_id,Formato,Publicado,Leído,Visualizaciones\ninstagram,AB12,reel,2026-11-01,2026-11-20,900\n';
  const mapped = remapHeader(text, 'Plataforma=platform,Formato=format,Publicado=published_at,Leído=observed_at,Visualizaciones=views');
  const { posts, errors } = parseOwnPosts(mapped);
  assert.deepEqual(errors, []);
  assert.equal(posts[0].metrics.views.value, 900);
});

test('comparación: con menos de 3 piezas puntuadas por período no concluye', () => {
  const mk = (id, day, views) => importInstagram([{ ...igItem(id, { views, reach: views }), timestamp: `2026-${day}T10:00:00Z` }], { observedAt: '2026-12-05' }).posts[0];
  const posts = [mk('IGAAB1', '10-05', 900), mk('IGAAB2', '10-12', 1000), mk('IGAAB3', '10-20', 1100), mk('IGAAB4', '11-03', 1900), mk('IGAAB5', '11-10', 2100), mk('IGAAB6', '11-18', 2000)];
  const scores = scoreAll(posts);
  const full = comparePeriods(posts, scores, { from: '2026-10-01', to: '2026-10-31' }, { from: '2026-11-01', to: '2026-11-30' });
  assert.equal(full.periodoA.piezas, 3);
  assert.equal(full.periodoB.piezas, 3);
  assert.ok(full.medianaVistasB === undefined && full.periodoB.medianaVistas > full.periodoA.medianaVistas);
  const few = comparePeriods(posts.slice(0, 4), scoreAll(posts.slice(0, 4)), { from: '2026-10-01', to: '2026-10-31' }, { from: '2026-11-01', to: '2026-11-30' });
  assert.equal(few.diferenciaPuntuacion, null);
  assert.match(few.conclusion, /no alcanza/);
});

test('CLI: own-import-ig, own-import-tiktok y own-compare de punta a punta', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-api-'));
  const ig = join(root, 'ig.json');
  const tt = join(root, 'tt.json');
  writeFileSync(ig, JSON.stringify([igItem('IGAAC1'), igItem('IGAAC2', { views: 1200 })]));
  writeFileSync(tt, JSON.stringify([{ id: '7000000000000000010', create_time: 1762000000, duration: 18, view_count: 900, like_count: 10, comment_count: 1, share_count: 2 }]));
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  const a = run('own-import-ig', ig, '--observed-at', '2026-11-20', '--watch-unit', 'ms');
  assert.equal(JSON.parse(a.stdout).added, 2, a.stderr);
  const b = run('own-import-tiktok', tt, '--observed-at', '2026-11-20');
  assert.equal(JSON.parse(b.stdout).added, 1, b.stderr);
  assert.equal(run('own-import-ig', ig).status, 1);
  assert.equal(run('own-compare', '--a-from', '2026-10-01', '--a-to', '2026-10-31', '--b-from', '2026-11-01', '--b-to', '2026-11-30').status, 0);
  rmSync(root, { recursive: true, force: true });
});
