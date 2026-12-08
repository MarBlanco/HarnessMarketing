import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { breakdown, classifyHook, detectCta, ffmpegAvailable, parseCaptions, parseSceneTimes, patternLibrary, probeVideo, safeLocalFile } from '../lib/av.mjs';
import { validate } from '../lib/validate.mjs';
import { parseOwnPosts, COLUMNS } from '../lib/own.mjs';
import { scoreAll } from '../lib/own-score.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const schema = JSON.parse(readFileSync(join(here, '..', 'schemas', 'av-breakdown.schema.json'), 'utf8'));
const bin = join(here, '..', 'bin', 'intel.mjs');
const SRT = '1\n00:00:00,000 --> 00:00:02,500\n¿Sabías que esto cambia el regalo?\n\n2\n00:00:02,500 --> 00:00:08,000\nTe muestro cómo lo hacemos <i>en el taller</i>.\n\n3\n00:00:08,000 --> 00:00:10,000\nGuardalo y escribinos por DM.\n';

test('subtítulos: SRT y VTT con coma o punto, etiquetas y cabecera', () => {
  const s = parseCaptions(SRT);
  assert.equal(s.length, 3);
  assert.equal(s[1].text, 'Te muestro cómo lo hacemos en el taller.');
  assert.equal(s[2].start, 8);
  const v = parseCaptions('WEBVTT\n\nNOTE x\n\n00:01.500 --> 00:03.000 align:start\nHola mundo\n');
  assert.deepEqual(v, [{ start: 1.5, end: 3, text: 'Hola mundo' }]);
  assert.deepEqual(parseCaptions('basura'), []);
  assert.deepEqual(parseCaptions('1\n00:00:05,000 --> 00:00:02,000\nal revés\n'), []);
});

test('gancho: clasifica por reglas simples y lo rotula heurística', () => {
  assert.equal(classifyHook('¿Sabías que esto cambia todo?'), 'pregunta');
  assert.equal(classifyHook('3 errores que cometés al regalar'), 'numero');
  assert.equal(classifyHook('Nunca compres un regalo sin esto'), 'negacion');
  assert.equal(classifyHook('Cómo armar una caja en 2 minutos'), 'promesa');
  assert.equal(classifyHook('Ayer me pasó algo con un cliente'), 'historia');
  assert.equal(classifyHook('Este es nuestro taller'), 'afirmacion');
});

test('llamado a la acción: detecta tipo y posición; sin frase no inventa', () => {
  const segs = parseCaptions(SRT);
  const c = detectCta(segs, 10);
  assert.equal(c.found, true);
  assert.equal(c.type, 'escribir');
  assert.equal(c.position, 'cierre');
  assert.equal(detectCta([{ start: 0, end: 2, text: 'Mirá este taller' }], 10).found, false);
  assert.equal(detectCta([{ start: 0, end: 2, text: 'Link en la bio para pedir' }], 20).type, 'enlace');
});

test('registro: cumple el esquema, calcula ritmo y declara lo que falta', () => {
  const full = breakdown({ id: 'instagram:AB12', platform: 'instagram', postId: 'AB12', durationSec: 10, segments: parseCaptions(SRT), cuts: [2, 4, 6, 8], scenes: 'manual', analyzedAt: '2026-12-06T00:00:00Z' });
  assert.deepEqual(validate(schema, full), []);
  assert.equal(full.cuts.perMinute, 24);
  assert.equal(full.cuts.avgShotSec, 2);
  assert.equal(full.hook.type, 'pregunta');
  assert.equal(full.speech.words > 10, true);
  const bare = breakdown({ id: 'tiktok:ZZ99', platform: 'tiktok', postId: 'ZZ99', durationSec: undefined, segments: [], analyzedAt: '2026-12-06T00:00:00Z' });
  assert.deepEqual(validate(schema, bare), []);
  assert.equal(bare.cuts, null);
  assert.equal(bare.cta.found, false);
  assert.ok(bare.limits.length >= 2);
  assert.match(bare.limits.join(' '), /reconocimiento de voz/);
});

test('escenas: lee pts_time de la salida de ffmpeg', () => {
  const out = 'n:   0 pts:  45 pts_time:1.5 duration: 1\nn:   1 pts: 90 pts_time:3.25 duration: 1\nn: 2 pts:0 pts_time:0';
  assert.deepEqual(parseSceneTimes(out), [1.5, 3.25]);
});

test('ffmpeg real: un video sintético de 3 colores da 2 cortes', { skip: !ffmpegAvailable() }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'intel-av-'));
  const f = join(dir, 'v.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=red:s=160x120:d=2:r=10', '-f', 'lavfi', '-i', 'color=c=blue:s=160x120:d=2:r=10', '-f', 'lavfi', '-i', 'color=c=green:s=160x120:d=2:r=10', '-filter_complex', '[0][1][2]concat=n=3:v=1:a=0', '-pix_fmt', 'yuv420p', f], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const p = probeVideo(f);
  assert.equal(p.error, undefined);
  assert.ok(Math.abs(p.durationSec - 6) < 0.5);
  assert.equal(p.cuts.length, 2);
  assert.ok(Math.abs(p.cuts[0] - 2) < 0.3 && Math.abs(p.cuts[1] - 4) < 0.3);
  assert.match(probeVideo(join(dir, 'no-existe.mp4')).error, /ffprobe/);
  rmSync(dir, { recursive: true, force: true });
});

test('biblioteca de patrones: agrupa con la puntuación y no concluye con menos de 3 piezas', () => {
  const H = COLUMNS.join(',');
  const row = (id, views) => `instagram,${id},,reel,2026-11-01,2026-11-20,5000,${views},${views},50,5,20,30,5,40,4,3,,40,30,30,producto,pregunta,`;
  const posts = parseOwnPosts(`${H}\n${[['AA11', 1000], ['AA12', 1100], ['AA13', 900], ['AA14', 4000], ['AA15', 1050], ['AA16', 950]].map(([i, v]) => row(i, v)).join('\n')}\n`).posts;
  const scores = scoreAll(posts);
  const mk = (id, q, cuts) => breakdown({ id: `instagram:${id}`, platform: 'instagram', postId: id, durationSec: 10, segments: parseCaptions(`1\n00:00:00,000 --> 00:00:02,000\n${q}\n`), cuts, scenes: 'manual', analyzedAt: '2026-12-06T00:00:00Z' });
  const bds = [mk('AA11', '¿Hola?', [5]), mk('AA12', '¿Chau?', [5]), mk('AA13', '¿Qué?', [5]), mk('AA14', 'Este es el taller', [1, 2, 3, 4, 5, 6])];
  const lib = patternLibrary(bds, scores);
  assert.equal(lib.analizadas, 4);
  const q = lib.tipo_de_gancho.find((g) => g.grupo === 'pregunta');
  assert.equal(q.piezas, 3);
  assert.equal(q.alcanza, true);
  assert.equal(lib.tipo_de_gancho.find((g) => g.grupo === 'afirmacion').alcanza, false);
  assert.match(lib.aviso, /correlaciones/);
});

test('CLI: av-analyze con subtítulos y cortes anotados, y av-patterns', () => {
  const root = mkdtempSync(join(tmpdir(), 'intel-avcli-'));
  const cap = join(root, 'c.srt');
  writeFileSync(cap, SRT);
  const run = (...a) => spawnSync('node', [bin, ...a, '--tenant', 'demo', '--root', root], { encoding: 'utf8' });
  const r = run('av-analyze', '--post', 'instagram:AB12', '--captions', cap, '--duration', '10', '--cuts', '2,4,6');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).registro.cuts.count, 3);
  assert.equal(run('av-analyze', '--post', 'youtube:x1').status, 1);
  const p = run('av-patterns');
  assert.equal(p.status, 0);
  assert.equal(JSON.parse(p.stdout).analizadas, 1);
  rmSync(root, { recursive: true, force: true });
});

test('seguridad: ffmpeg solo recibe archivos locales; URLs, protocolos, opciones y umbrales raros se rechazan', () => {
  const dir = mkdtempSync(join(tmpdir(), 'intel-sec-'));
  const f = join(dir, 'a.mp4');
  writeFileSync(f, 'x');
  assert.ok(safeLocalFile(f));
  for (const bad of ['http://x/y.mp4', 'https://x/y.mp4', 'concat:a|b', 'subfile,,start,0:a.mp4', 'file:///etc/passwd', 'rtmp://x/y', '-i', '', null, join(dir, 'no-existe.mp4'), dir]) assert.equal(safeLocalFile(bad), null, String(bad));
  assert.match(probeVideo('http://169.254.169.254/x').error, /URL|protocolo/);
  assert.match(probeVideo(f, { threshold: '0.3);movie=x' }).error, /umbral/);
  assert.match(probeVideo(f, { threshold: 2 }).error, /umbral/);
  rmSync(dir, { recursive: true, force: true });
});
