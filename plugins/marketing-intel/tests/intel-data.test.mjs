import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validate } from '../lib/validate.mjs';
import { AdapterRegistry, assertAdapter } from '../lib/adapters/index.mjs';
import { createManualAdapter, parseManual, parseVideoUrl } from '../lib/adapters/manual.mjs';
import { buildSearchUrl, createYouTubeAdapter, normalizeVideo, parseSearchResponse } from '../lib/adapters/youtube.mjs';
import { getStates, loadItems, loadSnapshots, purgeExpired, setState, upsertItems } from '../lib/library.mjs';
import { isoDurationToSec } from '../lib/model.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const schemas = resolve(here, '..', 'schemas');
const load = (n) => JSON.parse(readFileSync(join(schemas, `${n}.schema.json`), 'utf8'));
const NOW = new Date('2026-12-06T12:00:00Z');

// Respuestas sintéticas con la forma de los campos leídos en la documentación oficial.
const videoResp = (over = {}) => ({ items: [{ id: 'abc123XYZ_1', snippet: { channelId: 'UC1', channelTitle: 'Canal Uno', title: 'Cómo armar un regalo', description: 'd', publishedAt: '2026-12-01T10:00:00Z' }, statistics: { viewCount: '120000', likeCount: '4000', commentCount: '300' }, contentDetails: { duration: 'PT45S' }, ...over }] });
const channelResp = { items: [{ id: 'UC1', statistics: { subscriberCount: '15400', hiddenSubscriberCount: false, videoCount: '80' }, contentDetails: { relatedPlaylists: { uploads: 'UU1' } } }] };

test('todos los esquemas son JSON válido y tienen $id', () => {
  const files = readdirSync(schemas).filter((f) => f.endsWith('.schema.json'));
  assert.ok(files.length >= 6);
  for (const f of files) assert.match(JSON.parse(readFileSync(join(schemas, f), 'utf8')).$id, /^marketing-intel\//, f);
});

test('video-item: un item de YouTube válido pasa; sin rótulo de tipo o con tipo inventado falla', () => {
  const item = normalizeVideo(videoResp().items[0], channelResp.items[0], { now: NOW });
  const s = load('video-item');
  assert.deepEqual(validate(s, item), []);
  const bad = structuredClone(item);
  delete bad.metrics.views.kind;
  assert.ok(validate(s, bad).length > 0);
  const bad2 = structuredClone(item);
  bad2.metrics.views.kind = 'calculado';
  assert.ok(validate(s, bad2).length > 0);
  const bad3 = structuredClone(item);
  bad3.url = 'http://x';
  assert.ok(validate(s, bad3).length > 0);
});

test('YouTube: normaliza cifras, marca lo ausente como no_disponible y fija la caducidad a 30 días', () => {
  const noLikes = videoResp({ statistics: { viewCount: '500' } });
  const item = normalizeVideo(noLikes.items[0], { statistics: { hiddenSubscriberCount: true } }, { now: NOW });
  assert.equal(item.metrics.views.value, 500);
  assert.equal(item.metrics.likes.kind, 'no_disponible');
  assert.equal(item.metrics.likes.value, null);
  assert.equal(item.channel.subscribers.kind, 'no_disponible');
  assert.equal(item.retention.expiresAt, '2027-01-05T12:00:00.000Z');
  assert.equal(item.format, 'corto');
  assert.ok(item.flags.includes('formato_inferido_por_duracion'));
  assert.deepEqual(validate(load('video-item'), item), []);
  assert.equal(isoDurationToSec('PT1H2M3S'), 3723);
  assert.equal(isoDurationToSec('basura'), null);
});

test('YouTube: la URL de búsqueda lleva los filtros y se parsea la respuesta', () => {
  const u = new URL(buildSearchUrl({ q: 'regalos', regionCode: 'AR', relevanceLanguage: 'es', publishedAfter: '2026-11-01T00:00:00Z', apiKey: 'K' }));
  assert.equal(u.searchParams.get('regionCode'), 'AR');
  assert.equal(u.searchParams.get('order'), 'viewCount');
  assert.equal(u.searchParams.get('type'), 'video');
  const r = parseSearchResponse({ items: [{ id: { videoId: 'v1' }, snippet: { channelId: 'c1', title: 't', publishedAt: '2026-12-01T00:00:00Z' } }, { id: { channelId: 'solo-canal' } }] });
  assert.deepEqual(r.map((x) => x.videoId), ['v1']);
});

test('YouTube: sin clave no arranca; la clave no aparece en los errores; el tope de búsquedas corta', async () => {
  assert.throws(() => createYouTubeAdapter({}), /apiKey/);
  const SECRET = 'AIzaSyFAKE-clave-de-prueba';
  const boom = createYouTubeAdapter({ apiKey: SECRET, fetchImpl: async (u) => { throw new Error(`fallo ${u}`); } });
  await assert.rejects(() => boom.search({ q: 'x' }), (e) => !e.message.includes(SECRET) && /\[CLAVE\]/.test(e.message));
  const http = createYouTubeAdapter({ apiKey: SECRET, fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ error: { message: `cuota con ${SECRET}` } }) }) });
  await assert.rejects(() => http.search({ q: 'x' }), (e) => /403/.test(e.message) && !e.message.includes(SECRET));
  const calls = [];
  const lim = createYouTubeAdapter({ apiKey: SECRET, searchLimit: 2, fetchImpl: async (u) => { calls.push(u); return { ok: true, json: async () => ({ items: [] }) }; } });
  await lim.search({ q: 'a' });
  await lim.search({ q: 'b' });
  await assert.rejects(() => lim.search({ q: 'c' }), /tope de 2/);
  assert.equal(calls.length, 2);
  assert.equal(lim.quota().searchCallsLeft, 0);
});

test('YouTube: getByIds y línea base con respuestas grabadas, sin red', async () => {
  const responses = [videoResp(), channelResp, channelResp, { items: [{ contentDetails: { videoId: 'a' } }, { contentDetails: { videoId: 'b' } }, { contentDetails: { videoId: 'c' } }] }, { items: [{ statistics: { viewCount: '100' } }, { statistics: { viewCount: '300' } }, { statistics: { viewCount: '200' } }] }];
  const adapter = createYouTubeAdapter({ apiKey: 'K', now: () => NOW, fetchImpl: async () => ({ ok: true, json: async () => responses.shift() }) });
  const [item] = await adapter.getByIds(['abc123XYZ_1']);
  assert.equal(item.channel.subscribers.value, 15400);
  assert.equal(item.source.adapter, 'youtube');
  const b = await adapter.channelBaseline('UC1');
  assert.deepEqual(b, { type: 'canal', sampleSize: 3, medianViews: 200 });
});

test('manual: CSV con URL de cada plataforma; celdas vacías son no_disponible; errores con número de fila', () => {
  const csv = [
    'platform,url,title,channel,published_at,observed_at,views,likes,comments,subscribers,hashtags,region',
    'instagram,https://www.instagram.com/reel/C8abcDEF/,"Unboxing, regalo",tienda_demo,2026-11-30,2026-12-05,"45.200",3100,,,#regalos;#navidad,ar',
    'tiktok,https://www.tiktok.com/@demo/video/7412345678901234567,,demo,2026-12-01,2026-12-05,9000,,,,,',
    'youtube,https://youtu.be/dQw4w9WgXcQ,,,2026-12-01,2026-12-05,10,1,0,,,',
    'tiktok,https://ejemplo.com/video/1,,,2026-12-01,2026-12-05,1,,,,,',
    'instagram,https://www.instagram.com/p/XYZ/,,,,2026-12-05,1,,,,,',
  ].join('\n');
  const { items, errors } = parseManual(csv);
  assert.equal(items.length, 3);
  assert.equal(errors.length, 2);
  assert.match(errors[0], /fila 5/);
  assert.match(errors[1], /fila 6.*published_at/);
  const ig = items[0];
  assert.equal(ig.id, 'instagram:C8abcDEF');
  assert.equal(ig.metrics.views.value, 45200);
  assert.equal(ig.metrics.comments.kind, 'no_disponible');
  assert.equal(ig.regionCode, 'AR');
  assert.deepEqual(ig.hashtags, ['regalos', 'navidad']);
  assert.equal(ig.title, 'Unboxing, regalo');
  assert.equal(ig.source.method, 'manual');
  assert.equal(ig.retention.expiresAt, null);
  for (const it of items) assert.deepEqual(validate(load('video-item'), it), []);
  assert.deepEqual(parseVideoUrl('https://www.youtube.com/shorts/abcDEF12345'), { platform: 'youtube', platformVideoId: 'abcDEF12345' });
  assert.match(parseManual('a,b\n1,2').errors[0], /faltan columnas/);
});

test('contrato de adaptadores: el registro acepta los dos y rechaza uno que declara lo que no implementa', () => {
  const reg = new AdapterRegistry().register(createManualAdapter()).register(createYouTubeAdapter({ apiKey: 'K' }));
  assert.deepEqual(reg.list().sort(), ['manual', 'youtube']);
  assert.deepEqual(reg.forPlatform('youtube', 'search').map((a) => a.id), ['youtube']);
  assert.deepEqual(reg.forPlatform('tiktok').map((a) => a.id), ['manual']);
  assert.throws(() => assertAdapter({ id: 'x', platforms: ['youtube'], retentionDays: 1, quota: () => ({}), capabilities: { search: true, getByIds: false, channelBaseline: false, comments: false, transcript: false } }), /search/);
  assert.throws(() => reg.get('nope'), /no registrado/);
});

test('cambiar de fuente no cambia el catálogo: los dos adaptadores producen el mismo esquema', () => {
  const s = load('video-item');
  const a = normalizeVideo(videoResp().items[0], channelResp.items[0], { now: NOW });
  const { items } = parseManual('url,published_at,observed_at,views\nhttps://www.youtube.com/watch?v=abc123XYZ_1,2026-12-01,2026-12-06,120000');
  assert.deepEqual(validate(s, a), []);
  assert.deepEqual(validate(s, items[0]), []);
  assert.equal(items[0].id, a.id);
});

test('biblioteca: upsert, historial, purga de lo vencido y estado por cliente aislado', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-'));
  try {
    const old = normalizeVideo(videoResp().items[0], channelResp.items[0], { now: new Date('2026-10-01T00:00:00Z') });
    const fresh = normalizeVideo({ ...videoResp().items[0], id: 'nuevo000001' }, channelResp.items[0], { now: NOW });
    const manual = parseManual('url,published_at,observed_at,views\nhttps://youtu.be/manual00001,2026-11-01,2026-11-02,5').items[0];
    assert.deepEqual(upsertItems(root, [old, fresh, manual]), { added: 3, updated: 0 });
    assert.deepEqual(upsertItems(root, [fresh]), { added: 0, updated: 1 });
    assert.equal(loadItems(root).length, 3);
    assert.equal(loadSnapshots(root).length, 4);
    const r = purgeExpired(root, NOW);
    assert.equal(r.itemsRemoved, 1);
    assert.deepEqual(loadItems(root).map((i) => i.id).sort(), ['youtube:manual00001', 'youtube:nuevo000001']);
    assert.equal(loadSnapshots(root).every((s) => s.id !== old.id), true);
    setState(root, 'tienda-regalos', 'youtube:nuevo000001', { status: 'analizado', tags: ['navidad'] });
    assert.deepEqual(getStates(root, 'tienda-regalos')['youtube:nuevo000001'], { status: 'analizado', tags: ['navidad'] });
    assert.deepEqual(getStates(root, 'empresa-logistica'), {});
    assert.ok(existsSync(join(root, 'tenants', 'tienda-regalos', 'intel', 'library.json')));
    assert.equal(existsSync(join(root, 'tenants', 'empresa-logistica')), false);
    assert.throws(() => setState(root, '../otro', 'x', { status: 'nuevo' }), /inválido/);
    assert.throws(() => setState(root, 'tienda-regalos', 'x', { status: 'inventado' }), /estado/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
