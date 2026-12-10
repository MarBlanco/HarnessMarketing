import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, existsSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { safeLocalFile, hasBinary } from '../lib/util.mjs';
import { newTimeline, validateTimeline, timelineStats, totalDuration } from '../lib/timeline.mjs';
import { fromScript, toSrt, toVtt, toAss, parseSrt, wrapText, checkCaptions, srtTime } from '../lib/captions.mjs';
import { parseProbe, parseSilences, parseScenes } from '../lib/catalog.mjs';
import { parseLoudnorm, parseIntervals, qcVideo } from '../lib/qc.mjs';
import { buildRender, quoteForShell } from '../lib/render.mjs';
import { getProfile } from '../lib/profiles.mjs';
import { SFX, sfxInput } from '../lib/sounds.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const cli = join(here, '..', 'bin', 'video.mjs');
const ff = hasBinary('ffmpeg');

function sample() {
  const t = newTimeline({ project: 'demo', platform: 'reels' });
  t.clips = [
    { id: 'a', type: 'video', src: 'a.mp4', in: 0, out: 3, fx: { punch: true, grade: 'warm' } },
    { id: 'b', type: 'image', src: 'b.png', duration: 2, fx: { zoom: 'in' }, transition: { type: 'fade', dur: 0.5 } },
    { id: 'c', type: 'video', src: 'a.mp4', in: 1, out: 3, speed: 1, transition: { type: 'cut' } },
  ];
  t.captions = fromScript('Esto es una prueba de subtítulos con palabras resaltadas para redes', { start: 0, end: 5 });
  t.audio = { music: { src: 'm.wav', volume: 0.2, license: 'propia, sintetizada' }, sfx: [{ at: 2.5, kind: 'whoosh' }, { at: 0.2, kind: 'pop' }], loudness: -14 };
  return t;
}

test('safeLocalFile rechaza URL, protocolos y opciones', () => {
  for (const bad of ['http://x/y.mp4', 'concat:a|b', 'lavfi:testsrc', '-i', '', 'no-existe.mp4']) assert.throws(() => safeLocalFile(bad), undefined, bad);
  const d = mkdtempSync(join(tmpdir(), 'mvt-'));
  const f = join(d, 'x.txt');
  writeFileSync(f, 'x');
  assert.equal(safeLocalFile(f), f);
});

test('timeline: válido y duración con solape de transición', () => {
  const t = sample();
  assert.deepEqual(validateTimeline(t), []);
  assert.equal(totalDuration(t), 3 + 2 - 0.5 + 2);
  assert.equal(timelineStats(t).cuts, 2);
});

test('timeline: errores claros', () => {
  const t = sample();
  t.clips[0].out = 0; t.clips[1].transition = { type: 'magia' }; t.clips[2].id = 'a'; t.audio.music.license = '';
  const e = validateTimeline(t).join('|');
  assert.match(e, /in\/out inválidos/); assert.match(e, /transición desconocida/); assert.match(e, /id repetido/); assert.match(e, /license/);
  assert.ok(validateTimeline({ version: 1, platform: 'x', width: 1081, height: 1920, fps: 30, clips: [] }).length >= 3);
});

test('timeline stats avisa gancho lento, sin subtítulos ni sonido y plataforma verificada', () => {
  const t = newTimeline({ project: 'p', platform: 'tiktok' });
  t.clips = [{ id: 'a', type: 'video', src: 'a.mp4', in: 0, out: 200 }];
  const w = timelineStats(t).warnings.join('|');
  assert.match(w, /primeros 3 s/); assert.match(w, /sin subtítulos/); assert.match(w, /sin música/); assert.match(w, /máximo conocido de tiktok es 180/);
  assert.equal(getProfile('tiktok').verificado, true);
  assert.equal(getProfile('reels').verificado, false);
  assert.throws(() => getProfile('x'));
});

test('subtítulos: fromScript respeta 2 líneas y reparte el tiempo; SRT/VTT/ASS', () => {
  const caps = fromScript('uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiuno veintidos', { start: 0, end: 12 });
  assert.ok(caps.length >= 2);
  for (const c of caps) assert.ok(wrapText(c.text).length <= 2);
  assert.equal(caps.at(-1).end, 12);
  assert.equal(srtTime(3661.5), '01:01:01,500');
  assert.match(toSrt(caps), /^1\n00:00:00,000 --> /);
  assert.match(toVtt(caps), /^WEBVTT/);
  const ass = toAss(caps, { width: 1080, height: 1920 });
  assert.match(ass, /PlayResY: 1920/); assert.match(ass, /\{\\k\d+\}uno/); assert.match(ass, /Dialogue: 0,0:00:00\.00,/);
  assert.deepEqual(parseSrt(toSrt(caps)).map((c) => c.text), caps.map((c) => wrapText(c.text).join(' ')));
  assert.match(checkCaptions([{ start: 0, end: 0.3, text: 'texto bastante largo para leer' }]).join(), /poco para leerlo/);
});

test('parsers de ffprobe, silencios, escenas, loudnorm', () => {
  const p = parseProbe({ streams: [{ codec_type: 'video', width: 1080, height: 1920, r_frame_rate: '30000/1001', codec_name: 'h264' }, { codec_type: 'audio', codec_name: 'aac' }], format: { duration: '12.5' } }, 'x.mp4');
  assert.deepEqual([p.kind, p.duration, p.fps, p.hasAudio, p.orientation], ['video', 12.5, 29.97, true, 'vertical']);
  const rot = parseProbe({ streams: [{ codec_type: 'video', width: 1920, height: 1080, r_frame_rate: '30/1', side_data_list: [{ rotation: -90 }] }], format: { duration: '3' } }, 'y.mov');
  assert.equal(rot.orientation, 'vertical');
  assert.equal(parseProbe({ streams: [{ codec_type: 'video', width: 10, height: 10, r_frame_rate: '25/1' }], format: {} }, 'a.png').kind, 'image');
  assert.deepEqual(parseSilences('[silencedetect] silence_start: 1.5\n[silencedetect] silence_end: 3.25 | silence_duration: 1.75'), [{ start: 1.5, end: 3.25 }]);
  assert.deepEqual(parseScenes('[Parsed_showinfo_1 @ 0x1] n: 0 pts: 1 pts_time:2.5 pos'), [2.5]);
  assert.deepEqual(parseLoudnorm('x {\n "input_i" : "-20.1",\n "input_tp" : "-3.0",\n "input_lra" : "5" }'), { integrated: -20.1, truePeak: -3, range: 5 });
  assert.deepEqual(parseIntervals('black_start:1 black_end:2.5', 'black_start', 'black_end'), [{ start: 1, end: 2.5 }]);
});

test('render: arma filtros con cortes, transición, punch, ken burns, subtítulos, música con ducking y efectos', () => {
  const r = buildRender(sample(), { baseDir: '.', out: 'o.mp4', ass: 'captions.ass', verifyFiles: false });
  const f = r.filter;
  for (const s of ['zoompan', 'xfade=transition=fade', 'acrossfade', 'concat=n=2', 'crop=iw/1.15', 'ass=captions.ass', 'sidechaincompress', 'adelay=2500|2500', 'loudnorm=I=-14', 'colorbalance']) assert.ok(f.includes(s), s);
  assert.ok(r.args.includes('+faststart') && r.args.includes('yuv420p'));
  assert.equal(r.duration, 6.5);
  assert.equal(r.args.filter((x) => x === '-protocol_whitelist').length >= 4, true);
});

test('efectos: todos tienen receta', () => {
  for (const k of Object.keys(SFX)) assert.match(sfxInput(k), /=/);
  assert.throws(() => sfxInput('nada'));
});

test('CLI: sin ffmpeg-dependientes — timeline new/validate/stats y captions', { skip: !ff }, () => {
  const d = mkdtempSync(join(tmpdir(), 'mvc-'));
  const tl = join(d, 'tl.json');
  const run = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8' });
  assert.equal(run('timeline', 'new', '--project', 'x', '--platform', 'tiktok', '--out', tl).status, 0);
  assert.equal(run('timeline', 'validate', tl).status, 1);
  const c = join(d, 'c.json');
  assert.equal(run('captions', 'from-script', '--text', 'hola mundo esto es una prueba', '--out', c).status, 0);
  assert.equal(JSON.parse(readFileSync(c, 'utf8'))[0].words.length > 0, true);
  assert.match(run('sounds').stdout, /whoosh/);
});

test('integración real: material sintético -> render con ffmpeg -> QC', { skip: !ff, timeout: 240000 }, () => {
  const d = mkdtempSync(join(tmpdir(), 'mvr-'));
  const ffm = (...a) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-y', ...a], { cwd: d, encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr.slice(-400)); };
  ffm('-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=30:d=4', '-f', 'lavfi', '-i', 'sine=f=440:d=4', '-shortest', '-pix_fmt', 'yuv420p', 'a.mp4');
  ffm('-f', 'lavfi', '-i', 'color=c=0x2255aa:s=1600x1200:d=1', '-frames:v', '1', 'b.png');
  ffm('-f', 'lavfi', '-i', 'sine=f=220:d=10', 'm.wav');
  const t = sample();
  t.width = 540; t.height = 960; t.fps = 24;
  t.clips[0].out = 2; t.clips[2].in = 0; t.clips[2].out = 2;
  t.captions = fromScript('Prueba de subtítulos con palabras resaltadas', { start: 0, end: 4 });
  writeFileSync(join(d, 'tl.json'), JSON.stringify(t));
  const r = spawnSync(process.execPath, [cli, 'render', join(d, 'tl.json'), '--out', 'out.mp4', '--run', '--final'], { encoding: 'utf8' });
  assert.equal(r.status, 0, `${r.stdout.slice(-300)}\n${r.stderr.slice(-1200)}`);
  assert.ok(existsSync(join(d, 'out.mp4')));
  assert.ok(existsSync(join(d, 'captions.ass')));
  const q = qcVideo(join(d, 'out.mp4'), { platform: 'reels' });
  assert.equal(q.info.kind, 'video');
  assert.equal(q.info.width, 540);
  assert.equal(q.info.hasAudio, true);
  assert.equal(q.info.videoCodec, 'h264');
  assert.ok(Math.abs(q.info.duration - 5.5) < 0.6, `duración ${q.info.duration}`);
});

test('quoteForShell: comillas simples, sin expansión en POSIX ni PowerShell', () => {
  const BS = String.fromCharCode(92);
  assert.equal(quoteForShell(['-i', 'a b$(x).mp4'], 'posix'), "-i 'a b$(x).mp4'");
  assert.equal(quoteForShell(["it's"], 'posix'), `'it'${BS}''s'`);
  assert.equal(quoteForShell(["it's", 'a`b'], 'powershell'), "'it''s' 'a`b'");
  assert.equal(quoteForShell(['out.mp4'], 'posix'), 'out.mp4');
});

test('entradas: se rechazan listas de reproducción y formatos que leen otros archivos', { skip: !ff }, async () => {
  const { probe } = await import('../lib/catalog.mjs');
  const d = mkdtempSync(join(tmpdir(), 'mvs-'));
  writeFileSync(join(d, 'x.m3u8'), '#EXTM3U\n#EXTINF:1,\nfile:///etc/hosts\n');
  assert.throws(() => probe(join(d, 'x.m3u8')), /extensión no admitida/);
  writeFileSync(join(d, 'y.mp4'), 'ffconcat version 1.0\nfile /etc/hosts\n');
  assert.throws(() => probe(join(d, 'y.mp4')));
});

test('quoteForShell: PowerShell duplica también las comillas simples tipográficas', () => {
  assert.equal(quoteForShell(['a\u2019b'], 'powershell'), "'a\u2019\u2019b'");
});

test('modo liviano: baja resolución, pocos hilos, preset rápido, búsqueda en la entrada y sin ampliar a 2x', () => {
  const t = sample();
  t.width = 1080; t.height = 1920; t.clips[0].fx = { zoom: 'in', punch: true };
  const r = buildRender(t, { baseDir: '.', out: 'o.mp4', verifyFiles: false, lite: { width: 720, fps: 24, threads: 2 } });
  const a = r.args.join(' ');
  assert.match(a, /-threads 2 -filter_threads 1 -filter_complex_threads 1/);
  assert.match(a, /-preset veryfast -crf 28/);
  assert.match(a, /-ss 0 -t 3 -protocol_whitelist file -i/);
  assert.match(r.filter, /s=720x1280/);
  assert.ok(!r.filter.includes('2160') && !r.filter.includes('3840'), 'sin ampliar a 2x');
  assert.ok(!r.filter.includes('atrim=start'), 'sin atrim: ya se busca en la entrada');
  const full = buildRender(t, { baseDir: '.', out: 'o.mp4', verifyFiles: false });
  assert.ok(!full.args.includes('-threads') && full.args.includes('medium'));
});

test('audio: limitador de pico y fondo de ambiente solo sin música', () => {
  const t = sample();
  const con = buildRender(t, { verifyFiles: false });
  assert.match(con.filter, /alimiter=limit=0.56/);
  assert.match(con.filter, /TP=-2.5/);
  assert.doesNotMatch(con.filter, /\[amb\]/);
  t.audio.music = null;
  assert.match(buildRender(t, { verifyFiles: false }).filter, /\[amb\]/);
  t.audio.ambience = false;
  assert.doesNotMatch(buildRender(t, { verifyFiles: false }).filter, /\[amb\]/);
});

test('efectos de clip: color cine, viñeta, grano y destello entran en la cadena', () => {
  const t = sample();
  t.clips[0].fx = { grade: 'cine', vignette: true, grain: true, flash: true };
  const { filter } = buildRender(t, { verifyFiles: false });
  assert.match(filter, /curves=all=/);
  assert.match(filter, /vignette=/);
  assert.match(filter, /noise=alls=7/);
  assert.match(filter, /fade=t=in:st=0:d=0\.14:color=white/);
});

test('modo segmento: solo video del primer clip, sin audio', () => {
  const { args } = buildRender(sample(), { verifyFiles: false, segment: true, out: 'seg.mp4' });
  assert.ok(args.includes('-an'));
  assert.equal(args.at(-1), 'seg.mp4');
  assert.ok(!args.join(' ').includes('loudnorm'));
});

test('zona segura de subtítulos por plataforma: TikTok más alta que la base', async () => {
  const { safeBottom } = await import('../lib/profiles.mjs');
  assert.ok(safeBottom('tiktok') > safeBottom('feed'));
  assert.equal(safeBottom('desconocida'), 0.2);
  const cap = fromScript('hola mundo', { start: 0, end: 2 });
  const marginOf = (sb) => Number(toAss(cap, { safeBottom: sb }).match(/Default,[^\n]*?,2,\d+,\d+,(\d+),1/)[1]);
  assert.ok(marginOf(0.26) > marginOf(0.1));
});

test('transiciones nuevas: todas las de xfade y los whip validan; el whip desenfoca solo durante la transición', async () => {
  const { XFADE, TRANSITIONS } = await import('../lib/timeline.mjs');
  assert.ok(XFADE.length >= 50 && TRANSITIONS.includes('whipleft') && TRANSITIONS.includes('pixelize'));
  const t = sample();
  t.clips[1].transition = { type: 'whipleft', dur: 0.3 };
  assert.deepEqual(validateTimeline(t), []);
  const { filter } = buildRender(t, { verifyFiles: false });
  assert.match(filter, /xfade=transition=slideleft/);
  assert.match(filter, /gblur=sigma=28:sigmaV=0:steps=2:enable='between\(t,/);
});

test('rampa de velocidad, congelado y efectos nuevos: duración, validación y cadena', async () => {
  const { clipDuration } = await import('../lib/timeline.mjs');
  const c = { type: 'video', in: 0, out: 4, ramp: { from: 0.5, to: 2 } };
  assert.ok(Math.abs(clipDuration(c) - (4 / 1.5) * Math.log(4)) < 1e-9);
  assert.equal(clipDuration({ type: 'video', in: 0, out: 2, hold: 0.5 }), 2.5);
  const t = sample();
  t.clips[0].ramp = { from: 0.5, to: 2 }; t.clips[0].speed = 1;
  assert.ok(validateTimeline(t).some((m) => /speed o ramp/.test(m)));
  delete t.clips[0].speed;
  t.clips[0].fx = { grade: 'teal', glitch: true, handheld: true, stabilize: true, leak: true, reverse: true, lut: 'looks/calido.cube' };
  assert.deepEqual(validateTimeline(t), []);
  const { filter } = buildRender(t, { verifyFiles: false });
  for (const re of [/setpts='\(/, /rgbashift=/, /deshake=rx=32/, /gradients=/, /blend=all_mode=screen/, /reverse,/, /lut3d=file=/, /colorbalance=rs=-0\.06/]) assert.match(filter, re);
  t.clips[0].fx.lut = 'x.png';
  assert.ok(validateTimeline(t).some((m) => /\.cube/.test(m)));
});

test('denoise de audio solo si se pide', () => {
  const t = sample();
  assert.doesNotMatch(buildRender(t, { verifyFiles: false }).filter, /afftdn/);
});

test('tools: informa qué hay instalado sin fallar', () => {
  const r = spawnSync(process.execPath, [cli, 'tools'], { encoding: 'utf8' });
  assert.equal(r.status, 0);
  const j = JSON.parse(r.stdout);
  for (const k of ['ffmpeg', 'filtros', 'whisperCpp', 'autoEditor', 'remotion']) assert.ok(k in j);
});

test('title y autocut: avisan con claridad si falta la herramienta opcional', () => {
  const r = spawnSync(process.execPath, [cli, 'title'], { encoding: 'utf8' });
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /Uso: title/);
});

test('beats: BPM y fase de un tren de golpes sintético a 120 BPM', async () => {
  const { beatsFromOnsets } = await import('../lib/beats.mjs');
  const step = 256 / 11025;
  const on = new Float64Array(Math.round(30 / step));
  for (let t = 0.5; t < 30; t += 0.5) on[Math.round(t / step)] = 1;
  const r = beatsFromOnsets(on);
  assert.ok(Math.abs(r.bpm - 120) < 2, `bpm ${r.bpm}`);
  assert.ok(Math.abs(r.beats[1] - 0.5) < 0.06 || Math.abs(r.beats[0] - 0.5) < 0.06);
});

test('snapToBeats: el corte cae en el beat, mueve subtítulos y respeta rampas y la tolerancia', async () => {
  const { snapToBeats, clipStarts } = await import('../lib/beats.mjs');
  const t = newTimeline({ project: 'x', platform: 'reels' });
  t.clips = [
    { id: 'a', type: 'video', src: 'a.mp4', in: 0, out: 2.3 },
    { id: 'b', type: 'video', src: 'b.mp4', in: 0, out: 2 },
    { id: 'c', type: 'video', src: 'c.mp4', in: 0, out: 2, ramp: { from: 0.5, to: 1 } },
    { id: 'd', type: 'video', src: 'd.mp4', in: 0, out: 2 },
  ];
  t.captions = [{ start: 2.4, end: 3, text: 'hola' }];
  const beats = Array.from({ length: 40 }, (_, i) => i * 0.5);
  const { timeline, moves } = snapToBeats(t, beats, { sourceDuration: () => 100 });
  assert.equal(clipStarts(timeline)[1].s0, 2.5);
  assert.ok(moves.length >= 1 && moves[0].ajuste === 0.2);
  assert.ok(timeline.captions[0].start > 2.4, 'el subtítulo acompaña al corte');
  assert.equal(timeline.clips[2].out, 2, 'clip con rampa intacto');
  assert.deepEqual(validateTimeline(timeline), []);
  const none = snapToBeats(t, [0.9, 5.2], { tol: 0.05, sourceDuration: () => 100 });
  assert.equal(none.moves.length, 0);
});

test('autoSfx: whoosh en transiciones, click en cortes secos, sin pisar los existentes', async () => {
  const { autoSfx } = await import('../lib/beats.mjs');
  const t = sample();
  t.audio.sfx = [];
  const r = autoSfx(t);
  assert.equal(r.added, 2);
  assert.deepEqual(r.timeline.audio.sfx.map((s) => s.kind), ['whoosh', 'click']);
  assert.equal(autoSfx(r.timeline).added, 0);
});

test('color: lectura de signalstats y plan hacia la mediana sin pasarse de los límites', async () => {
  const { parseSignalstats, matchPlan } = await import('../lib/color.mjs');
  const m = parseSignalstats('lavfi.signalstats.YAVG=100\nlavfi.signalstats.SATAVG=10\nlavfi.signalstats.YAVG=120\nlavfi.signalstats.SATAVG=14');
  assert.equal(m.y, 110);
  assert.equal(m.sat, 12);
  const plan = matchPlan([{ y: 60, sat: 5 }, { y: 130, sat: 12 }, { y: 200, sat: 30 }]);
  assert.ok(plan[0].b > 0 && plan[2].b < 0 && plan[1].b === 0);
  assert.ok(plan[0].b <= 0.12 && plan[2].s >= 0.8 && plan[0].s <= 1.25);
});

test('revisión: puntos de la hoja de contacto (inicio, cada corte o transición, final)', async () => {
  const { reviewPoints } = await import('../lib/review.mjs');
  const pts = reviewPoints(sample());
  assert.equal(pts.length, sample().clips.length + 1);
  assert.equal(pts[0].label, 'inicio');
  assert.match(pts[1].label, /fade/);
  assert.equal(pts.at(-1).label, 'final');
});

test('zoom con suavizado, match de color, estilos de texto y efectos de sonido nuevos', () => {
  const t = sample();
  t.clips[0].fx = { zoom: 'in', match: { b: 0.05, s: 1.1 } };
  const { filter } = buildRender(t, { verifyFiles: false });
  assert.ok(filter.includes('*(3-2*'), 'zoompan con smoothstep');
  assert.ok(filter.includes('eq=brightness=0.05:saturation=1.1'));
  t.clips[0].fx.match = { b: 2, s: 1 };
  assert.ok(validateTimeline(t).some((m) => m.includes('match')));
  const caps = [{ start: 0, end: 2, text: 'Oferta', style: 'title' }, { start: 2, end: 4, text: '$ 5000', style: 'price' }, { start: 4, end: 6, text: 'Escribinos', style: 'cta' }];
  const ass = toAss(caps);
  for (const st of ['Style: Title', 'Style: Price', 'Style: Cta', ',Title,', ',Price,', ',Cta,']) assert.ok(ass.includes(st), st);
  const bad = sample();
  bad.captions[0].style = 'raro';
  assert.ok(validateTimeline(bad).some((m) => m.includes('style')));
  for (const k of ['boom', 'glitch', 'sparkle']) assert.ok(SFX[k] && sfxInput(k));
});

test('estudio: grade studio, claridad, parpadeo de luz y balance de blancos entre tomas', async () => {
  const t = sample();
  t.clips[0].fx = { grade: 'studio', clarity: true, pulse: true, match: { b: 0, s: 1, r: 0.03, bl: -0.02 } };
  assert.deepEqual(validateTimeline(t), []);
  const { filter } = buildRender(t, { verifyFiles: false });
  for (const re of [/colortemperature=temperature=6300/, /unsharp=13:13/, /eq=brightness='0\.28\*exp/, /colorbalance=rm=0\.03:bm=-0\.02/]) assert.match(filter, re);
  t.clips[0].fx.pulse = -1;
  assert.ok(validateTimeline(t).some((m) => /pulse/.test(m)));
  t.clips[0].fx.pulse = 1; t.clips[0].fx.match.r = 0.9;
  assert.ok(validateTimeline(t).some((m) => /match\.r/.test(m)));
  const { matchPlan } = await import('../lib/color.mjs');
  const plan = matchPlan([{ y: 100, sat: 10, u: 120, v: 140 }, { y: 100, sat: 10, u: 128, v: 128 }, { y: 100, sat: 10, u: 136, v: 118 }]);
  assert.equal(plan[1].r, 0);
  assert.ok(plan[0].bl > 0 && plan[2].bl < 0 && Math.abs(plan[0].r) <= 0.06);
});

test('mejor tramo: lectura de cuadros, puntaje y selección sin solapar', async () => {
  const { parseFrames, scoreWindows, pickTop, SAMPLE_FPS } = await import('../lib/best.mjs');
  const txt = 'frame:0    pts:0       pts_time:0\nlavfi.signalstats.YAVG=100\nlavfi.signalstats.YDIF=2\nframe:1    pts:1       pts_time:0.25\nlavfi.signalstats.YAVG=110\n';
  const p = parseFrames(txt, ['YAVG', 'YDIF']);
  assert.equal(p.length, 2);
  assert.equal(p[0].YAVG, 100);
  assert.equal(p[0].YDIF, 2);
  assert.equal(p[1].t, 0.25);
  // 10 s: los segundos 4 a 7 son nítidos y bien expuestos; el resto, borroso y oscuro
  const frames = [];
  for (let i = 0; i < 10 * SAMPLE_FPS; i++) {
    const t = i / SAMPLE_FPS, good = t >= 4 && t < 7;
    frames.push({ t, YAVG: good ? 120 : 20, YDIF: 3, edge: good ? 40 : 5 });
  }
  const w = scoreWindows(frames, 3);
  const top = pickTop(w, 2);
  assert.equal([...top].sort((a, b) => b.score - a.score)[0].start, 4);
  assert.ok(top.length === 2 && top[0].end <= top[1].start + 1e-9);
  assert.deepEqual(scoreWindows(frames, 30), []);
  frames[20].YDIF = 90; // corte brusco dentro de la ventana buena
  assert.ok(scoreWindows(frames, 3).find((x) => x.start === 4).cut);
});

test('variante de gancho: cambia el texto y el tramo sin mover la duración ni los subtítulos', async () => {
  const { hookVariant } = await import('../lib/variants.mjs');
  const { clipDuration } = await import('../lib/timeline.mjs');
  const t = sample();
  t.clips[0].type = 'video'; t.clips[0].in = 0; t.clips[0].out = 3; delete t.clips[0].duration;
  t.captions = [{ start: 0.2, end: 2, text: 'Original', words: [{ t: 'Original', start: 0.2, end: 2 }] }];
  const before = clipDuration(t.clips[0]);
  const v = hookVariant(t, { text: 'Otro gancho', src: 'otro.mp4', in: 5 });
  assert.equal(v.captions[0].text, 'Otro gancho');
  assert.equal(v.captions[0].words, undefined);
  assert.equal(v.clips[0].src, 'otro.mp4');
  assert.equal(v.clips[0].in, 5);
  assert.equal(clipDuration(v.clips[0]), before);
  assert.equal(t.captions[0].text, 'Original');
  assert.throws(() => hookVariant(t, {}), /texto nuevo/);
});

test('corrección de volumen: ganancia hacia el objetivo, acotada', async () => {
  const { gainFor } = await import('../lib/loudfix.mjs');
  assert.equal(gainFor(-18.88, -14), 4.88);
  assert.equal(gainFor(-40, -14), 9);
  assert.equal(gainFor(-3, -14), -11);
  assert.equal(gainFor(0, -14), -12);
  assert.equal(gainFor(-14, -14), 0);
});

test('portada: título con palabra resaltada, líneas, zona de la grilla y candidatos por impacto', async () => {
  const { parseTitle, wrapWords, coverLayout, coverAss, coverWarnings } = await import('../lib/cover.mjs');
  const { scoreCoverFrames } = await import('../lib/best.mjs');
  const w = parseTitle('Velas *para regalar* hoy');
  assert.deepEqual(w.map((x) => x.hi), [false, true, true, false]);
  assert.deepEqual(w.map((x) => x.w), ['Velas', 'para', 'regalar', 'hoy']);
  const lay = coverLayout(1080, 1920);
  assert.equal(lay.gridTop, 240); // 3:4 centrado sobre 9:16: 1440 de alto visibles
  assert.equal(lay.gridBottom, 1680);
  const lines = wrapWords(w, lay.maxChars);
  assert.ok(lines.length >= 2 && lines.every((l) => l.map((x) => x.w).join(' ').length <= lay.maxChars));
  const ass = coverAss('Velas *para regalar*', { width: 1080, height: 1920 });
  assert.match(ass, /Style: Cover,.*,3,/); // BorderStyle 3 = caja
  assert.ok(ass.includes('&H0000E6FF}para'));
  const y = Number(ass.match(/\pos\(\d+,(\d+)\)/)[1]);
  assert.ok(y > lay.gridTop && y < lay.gridBottom);
  assert.deepEqual(coverWarnings('Velas *para regalar*', 1080, 1920), []);
  assert.ok(coverWarnings('uno dos tres cuatro cinco seis siete ocho', 1080, 1920).length >= 2);
  assert.ok(coverWarnings('Supercalifragilisticoespialidoso *grande*', 1080, 1920).some((m) => /supera/.test(m)));
  const frames = [];
  for (let i = 0; i < 40; i++) {
    const t = i / 4, good = Math.abs(t - 5) < 0.3;
    frames.push({ t, YAVG: 120, SATAVG: good ? 60 : 20, YDIF: good ? 1 : 15, edge: good ? 50 : 10 });
  }
  const top = scoreCoverFrames(frames, { n: 2, minGap: 1.5 });
  assert.equal(top.length, 2);
  assert.ok(Math.abs(top[0].at - 5) < 0.3);
  assert.ok(Math.abs(top[0].at - top[1].at) >= 1.5);
});

test('checklist de publicación: lo medido bloquea o avisa y lo humano queda siempre pendiente', async () => {
  const { buildChecklist, checklistStatus, renderChecklist, MANUAL } = await import('../lib/publish.mjs');
  const qc = {
    info: { kind: 'video', width: 1080, height: 1920, videoCodec: 'h264', duration: 30, hasAudio: true },
    loudness: { integrated: -14.2, truePeak: -2.5, range: 8 }, black: [], frozen: [],
  };
  const t = sample();
  t.captions = [{ start: 0.3, end: 2.5, text: 'Hola' }];
  const items = buildChecklist({ qc, platform: 'reels', timeline: t, cover: { exists: true, path: 'p.png', width: 1080, height: 1920 } });
  const st = checklistStatus(items);
  assert.equal(st.falla, 0);
  assert.ok(st.manual >= MANUAL.length);
  assert.ok(items.some((i) => i.id === 'M4' && i.estado === 'manual'));
  assert.match(renderChecklist(items, { platform: 'reels', video: 'v.mp4' }), /pendiente de aprobación humana/);
  // fallas duras: pico alto, portada inexistente y duración sobre el máximo verificado
  const mal = buildChecklist({ qc: { ...qc, info: { ...qc.info, duration: 400 }, loudness: { integrated: -9, truePeak: -0.2, range: 8 }, black: [{ start: 1, end: 2 }] }, platform: 'tiktok', cover: { exists: false, path: 'x.png' } });
  const sm = checklistStatus(mal);
  assert.ok(sm.falla >= 3 && !sm.listo);
  assert.ok(mal.find((i) => i.id === 'negros').estado === 'revisar');
  assert.match(renderChecklist(mal), /No está listo/);
  // música de terceros: licencia a confirmar; sin portada: se avisa
  t.audio = { ...(t.audio ?? {}), music: { src: 'musica.mp3' } };
  const conMusica = buildChecklist({ qc, platform: 'reels', timeline: t });
  assert.equal(conMusica.find((i) => i.id === 'musica').estado, 'manual');
  assert.equal(conMusica.find((i) => i.id === 'portada').estado, 'revisar');
});

test('portada por marca: colores, tipografía y posición salen de brand.visual', async () => {
  const { assColor, coverStyle, coverAss } = await import('../lib/cover.mjs');
  assert.equal(assColor('#FF8800'), '&H000088FF'); // ASS usa BGR
  assert.equal(assColor('#00ff00', 128), '&H8000FF00');
  assert.equal(assColor('rojo'), null);
  const def = coverStyle();
  assert.equal(def.position, 'arriba');
  const st = coverStyle({ accentColor: '#FF8800', textColor: '#101010', boxColor: '#FFFFFF', boxOpacity: 1, font: 'Georgia', titlePosition: 'abajo' });
  assert.equal(st.accent, '&H000088FF');
  assert.equal(st.box, '&H00FFFFFF');
  const arriba = coverAss('Velas *para regalar*', { width: 1080, height: 1920 });
  const abajo = coverAss('Velas *para regalar*', { width: 1080, height: 1920, style: st });
  assert.ok(abajo.includes('Style: Cover,Georgia,'));
  assert.ok(abajo.includes('&H000088FF}para'));
  const y = (a) => Number(a.match(/\pos\(\d+,(\d+)\)/)[1]);
  assert.ok(y(abajo) > y(arriba));
  assert.deepEqual(coverStyle({ titlePosition: 'otro', accentColor: 'x' }).position, 'arriba');
});

test('material: tramos que no caben, archivos que faltan y repetidos', async () => {
  const { checkMaterial } = await import('../lib/material.mjs');
  const t = sample();
  const kindOf = (s) => (t.clips.find((c) => c.src === s)?.type === 'image' ? 'image' : 'video');
  const ok = checkMaterial(t, (s) => ({ duration: 100, kind: kindOf(s) }));
  assert.deepEqual(ok.filter((x) => x.nivel === 'falla'), []);
  const corto = checkMaterial(t, () => ({ duration: 0.5, kind: 'video' }));
  assert.ok(corto.some((x) => x.nivel === 'falla' && /pasa del final/.test(x.texto)));
  assert.ok(checkMaterial(t, () => null).every((x) => x.nivel === 'falla'));
  assert.ok(checkMaterial(t, () => ({ duration: 100, kind: 'image' })).some((x) => /no es un video/.test(x.texto)));
  assert.ok(checkMaterial(t, () => ({ duration: 100, kind: 'video' })).some((x) => /no es una imagen/.test(x.texto)));
  const rep = structuredClone(t);
  rep.clips[1] = { ...rep.clips[0], id: 'dup' };
  assert.ok(checkMaterial(rep, (s) => ({ duration: 100, kind: kindOf(s) })).some((x) => x.nivel === 'aviso' && /repiten/.test(x.texto)));
});

test('legibilidad: fondo claro o cargado se señala; zona de subtítulos según plataforma', async () => {
  const { judgeCaption, captionBand } = await import('../lib/legibility.mjs');
  assert.deepEqual(judgeCaption('hola', { YAVG: 120, edge: 20 }), []);
  assert.equal(judgeCaption('hola', { YAVG: 210, edge: 20 }).length, 1);
  assert.equal(judgeCaption('hola', { YAVG: 210, edge: 90 }).length, 2);
  const tt = captionBand(1080, 1920, 'tiktok'), ig = captionBand(1080, 1920, 'reels');
  assert.ok(tt.y + tt.h < ig.y + ig.h); // TikTok tapa más abajo
});

test('portada A/B: exige dos títulos distintos', async () => {
  const { makeCoverAB } = await import('../lib/cover.mjs');
  assert.throws(() => makeCoverAB('x.mp4', 'o.png', { textA: 'a' }), /dos títulos/);
  assert.throws(() => makeCoverAB('x.mp4', 'o.png', { textA: 'a', textB: ' a ' }), /iguales/);
});

test('registro: valida datos, no inventa métricas y no concluye con pocos datos', async () => {
  const { emptyRegistry, addEntry, addMetrics, report, renderReport, MIN_PER_GROUP } = await import('../lib/registry.mjs');
  const reg = emptyRegistry();
  addEntry(reg, { id: 'v1', video: 'a.mp4', hookText: '¿Qué regalar?', hookType: 'pregunta', coverVariant: 'A', published: '2026-12-01' });
  assert.throws(() => addEntry(reg, { id: 'v1', video: 'a.mp4' }), /ya existe/);
  assert.throws(() => addEntry(reg, { id: 'v2', video: 'a.mp4', hookType: 'magico' }), /desconocido/);
  assert.throws(() => addEntry(reg, { id: 'v2', video: 'a.mp4', published: 'ayer' }), /AAAA-MM-DD/);
  assert.deepEqual(report(reg), []); // sin métricas no hay filas
  assert.throws(() => addMetrics(reg, 'v1', { date: '2026-12-03' }), /al menos una métrica/);
  assert.throws(() => addMetrics(reg, 'v1', { date: '2026-12-03', views: -1 }), />= 0/);
  assert.throws(() => addMetrics(reg, 'nada', { date: '2026-12-03', views: 1 }), /no existe/);
  addMetrics(reg, 'v1', { date: '2026-12-03', views: 1000, saves: 20, retention3s: 0.6 });
  const rows = report(reg);
  assert.equal(rows[0].vistasPromedio, 1000);
  assert.equal(rows[0].guardadosPorMilVistas, 20);
  assert.equal(rows[0].concluyente, false);
  assert.match(renderReport(rows, 'hook'), /pocos datos/);
  assert.ok(MIN_PER_GROUP >= 5);
  assert.equal(report(reg, 'cover')[0].grupo, 'A');
});

test('locución: valida el timeline, mezcla en el render y avisa en el checklist', async () => {
  const { validateVoiceOptions } = await import('../lib/voice.mjs');
  const { buildChecklist } = await import('../lib/publish.mjs');
  const QC = { info: { kind: 'video', width: 1080, height: 1920, videoCodec: 'h264', duration: 30, hasAudio: true }, loudness: { integrated: -14.2, truePeak: -2.5, range: 8 }, black: [], frozen: [] };
  const t = sample();
  t.audio.music = null;
  t.audio.voiceover = { src: 'voz.wav', at: 0.3, volume: 1, synthetic: true };
  assert.deepEqual(validateTimeline(t), []);
  const { filter } = buildRender(t, { verifyFiles: false });
  assert.match(filter, /adelay=300\|300,apad=whole_dur=/);
  assert.match(filter, /amix=inputs=2/);
  // con música, el ducking bajo locución no está soportado: se exige duck false
  t.audio.music = { src: 'm.mp3', license: 'propia', volume: 0.12 };
  assert.ok(validateTimeline(t).some((m) => /duck en false/.test(m)));
  t.audio.music.duck = false;
  assert.deepEqual(validateTimeline(t), []);
  // con tramos de voz, la música puede bajar sola
  t.audio.music.duck = true;
  t.audio.voiceover = { src: 'voz.wav', at: 1, speech: [[0, 1], [1.5, 3]] };
  assert.deepEqual(validateTimeline(t), []);
  const fd = buildRender(t, { verifyFiles: false }).filter;
  assert.match(fd, /\[m0\]volume='if\(gt\(between\(t,0\.9,2\.15\)\+between\(t,2\.4,4\.15\),0\),0\.2,1\)':eval=frame/);
  t.audio.voiceover.speech = [[2, 1]];
  assert.ok(validateTimeline(t).some((m) => /speech/.test(m)));
  t.audio.music.duck = false;
  t.audio.voiceover = { src: '', at: -1, volume: 3, synthetic: 'si' };
  const errs = validateTimeline(t).join('|');
  for (const re of [/src faltante/, /at debe ser/, /volume entre/, /synthetic debe ser/]) assert.match(errs, re);
  // checklist: la voz sintética se rotula y la grabada pide consentimiento
  t.audio.voiceover = { src: 'voz.wav', synthetic: true };
  const ck = buildChecklist({ qc: QC, timeline: t });
  assert.match(ck.find((i) => i.id === 'voz').texto, /sintética/);
  t.audio.voiceover = { src: 'yo.wav' };
  assert.match(buildChecklist({ qc: QC, timeline: t }).find((i) => i.id === 'voz').texto, /consentimiento/);
  // opciones de síntesis
  assert.deepEqual(validateVoiceOptions({ text: 'hola', rate: 0 }), []);
  assert.ok(validateVoiceOptions({ text: ' ' }).length);
  assert.ok(validateVoiceOptions({ text: 'x'.repeat(4001) }).length);
  assert.ok(validateVoiceOptions({ text: 'x', rate: 11 }).length);
  assert.ok(validateVoiceOptions({ text: 'x', rate: 1.5 }).length);
});

test('locución: render real con una voz grabada y música baja (si hay ffmpeg)', { skip: !ff }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'locucion-'));
  const run = (args) => spawnSync('ffmpeg', ['-y', '-v', 'error', ...args], { encoding: 'utf8' });
  assert.equal(run(['-f', 'lavfi', '-i', 'testsrc=size=640x640:rate=1:duration=1', '-frames:v', '1', join(dir, 'a.png')]).status, 0);
  assert.equal(run(['-f', 'lavfi', '-i', 'sine=frequency=300:duration=3', '-ar', '48000', join(dir, 'voz.wav')]).status, 0);
  assert.equal(run(['-f', 'lavfi', '-i', 'sine=frequency=120:duration=6', '-ar', '48000', join(dir, 'musica.wav')]).status, 0);
  const t = newTimeline({ project: 'locucion', platform: 'reels' });
  t.clips = [{ id: 'a', type: 'image', src: 'a.png', duration: 2 }, { id: 'b', type: 'image', src: 'a.png', duration: 2 }];
  t.audio.music = { src: 'musica.wav', volume: 0.12, duck: false, license: 'tono de prueba' };
  t.audio.voiceover = { src: 'voz.wav', at: 0.2, synthetic: true };
  writeFileSync(join(dir, 'timeline.json'), JSON.stringify(t));
  const r = spawnSync('node', [cli, 'render', join(dir, 'timeline.json'), '--out', join(dir, 'out.mp4'), '--run', '--width', '270', '--fps', '10'], { encoding: 'utf8', timeout: 90000 });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const vd = spawnSync('ffmpeg', ['-hide_banner', '-i', join(dir, 'out.mp4'), '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' });
  assert.doesNotMatch(vd.stderr, /mean_volume: -91/); // no quedó en silencio
});

test('grabación de pantalla: focus recorta la región y clicks resalta el punto', () => {
  const t = sample();
  t.clips[0].fx = { fit: 'blur', focus: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 }, clicks: [{ at: 0.5, x: 0.3, y: 0.4 }] };
  assert.deepEqual(validateTimeline(t), []);
  const { filter } = buildRender(t, { verifyFiles: false });
  assert.match(filter, /crop=iw\*0\.5:ih\*0\.4:iw\*0\.1:ih\*0\.2/);
  assert.match(filter, /drawbox=x=iw\*0\.3-iw\*0\.045.*between\(t,0\.5,1\.1\)/);
  assert.ok(filter.indexOf('crop=iw*0.5') < filter.indexOf('drawbox')); // recorta primero, resalta después
  t.clips[0].fx.focus = { x: 0.8, y: 0.2, w: 0.5, h: 0.4 };
  assert.ok(validateTimeline(t).some((m) => /focus/.test(m)));
  t.clips[0].fx.focus = { x: 0, y: 0, w: 0.05, h: 0.4 };
  assert.ok(validateTimeline(t).some((m) => /focus/.test(m)));
  t.clips[0].fx = { clicks: [{ at: 0, x: 1.5, y: 0.2 }] };
  assert.ok(validateTimeline(t).some((m) => /clicks/.test(m)));
  t.clips[0].fx = { clicks: Array.from({ length: 21 }, () => ({ at: 0, x: 0.5, y: 0.5 })) };
  assert.ok(validateTimeline(t).some((m) => /hasta 20/.test(m)));
  t.clips[0].fx = {};
  t.clips[1].fx = { focus: { x: 0, y: 0, w: 0.5, h: 0.5 } }; // el clip 1 es una imagen
  assert.ok(validateTimeline(t).some((m) => /solo para videos/.test(m)));
});

test('grabación de pantalla: render real con focus y clicks (si hay ffmpeg)', { skip: !ff }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'pantalla-'));
  const src = join(dir, 'pantalla.mp4');
  const g = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc=size=1280x720:rate=24:duration=2', '-pix_fmt', 'yuv420p', src]);
  assert.equal(g.status, 0);
  const t = newTimeline({ project: 'pantalla', platform: 'reels' });
  t.clips = [{ id: 'a', type: 'video', src: 'pantalla.mp4', in: 0, out: 2, fx: { fit: 'blur', focus: { x: 0.1, y: 0.2, w: 0.5, h: 0.4 }, clicks: [{ at: 0.5, x: 0.5, y: 0.5 }] } }];
  writeFileSync(join(dir, 'timeline.json'), JSON.stringify(t));
  const r = spawnSync('node', [cli, 'render', join(dir, 'timeline.json'), '--out', join(dir, 'out.mp4'), '--run', '--width', '360', '--fps', '12'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(existsSync(join(dir, 'out.mp4')));
});

test('estilo por cliente: rellena lo no definido y respeta lo que ya está en el timeline', async () => {
  const { applyStyle, captionOpts, validateVideoStyle, loadVideoStyle } = await import('../lib/style.mjs');
  const t = newTimeline({ project: 'demo', platform: 'reels' });
  t.clips = [
    { id: 'a', type: 'video', src: 'a.mp4', in: 0, out: 3, fx: { grade: 'cool' } },
    { id: 'b', type: 'image', src: 'b.png', duration: 2 },
    { id: 'c', type: 'image', src: 'c.png', duration: 2, fx: { zoom: 'out' }, transition: { type: 'cut' } },
  ];
  t.audio.music = { src: 'm.mp3', license: 'propia', volume: 0.5 };
  const v = { captions: { font: 'Georgia', primaryColor: '#FFFFFF', highlightColor: '#E8567A' }, grade: 'warm', zoom: 'in', transition: { type: 'fade', dur: 0.3 }, music: { volume: 0.2, duck: true } };
  const { timeline: o, changes } = applyStyle(t, v);
  assert.equal(o.clips[0].fx.grade, 'cool'); // lo definido manda
  assert.equal(o.clips[1].fx.grade, 'warm');
  assert.equal(o.clips[1].fx.zoom, 'in');
  assert.equal(o.clips[2].fx.zoom, 'out');
  assert.equal(o.clips[1].transition.type, 'fade');
  assert.equal(o.clips[2].transition.type, 'cut'); // ya tenía transición
  assert.equal(o.clips[0].transition, undefined); // el primer clip no lleva
  assert.equal(o.audio.music.volume, 0.5);
  assert.equal(o.audio.music.duck, true);
  assert.deepEqual(validateTimeline(o), []);
  assert.ok(changes.length > 3);
  assert.equal(t.clips[1].fx, undefined); // no muta la original
  const co = captionOpts(o);
  assert.equal(co.font, 'Georgia');
  assert.equal(co.primary, '&H007A56E8'); // #E8567A -> BGR
  assert.equal(captionOpts(o, 'Arial').font, 'Arial'); // --font pisa
  assert.deepEqual(applyStyle(t, undefined).changes, []);
  assert.match(validateVideoStyle({ grade: 'rosa' })[0], /grade/);
  assert.match(validateVideoStyle({ captions: { font: "a'b" } })[0], /tipografía/);
  assert.match(validateVideoStyle({ inventado: 1 })[0], /desconocido/);
  assert.throws(() => applyStyle(t, { zoom: 'zzz' }), /inválido/);
  // timeline a mano con tipografía peligrosa: se ignora
  assert.equal(captionOpts({ style: { captions: { font: 'x,y' } } }).font, undefined);
  // el ejemplo de la tienda trae un bloque video válido
  const r = loadVideoStyle('tienda-regalos', join(here, '..', '..', '..'));
  assert.deepEqual(validateVideoStyle(r.video), []);
  assert.throws(() => loadVideoStyle('no-existe', join(here, '..', '..', '..')), /no encuentro/);
});

test('locución con Kokoro: valida opciones sin necesitar el modelo y sintetiza si está instalado', async () => {
  const { synthesizeKokoro, kokoroAvailable, kokoroPaths } = await import('../lib/voice.mjs');
  assert.throws(() => synthesizeKokoro('', 'x.wav'), /falta el texto/);
  assert.throws(() => synthesizeKokoro('hola', 'x.wav', { speed: 3 }), /speed/);
  assert.throws(() => synthesizeKokoro('hola', 'x.wav', { voice: 'No Valida' }), /voice/);
  assert.match(kokoroPaths().model, /kokoro-v1\.0\.onnx$/);
  if (!kokoroAvailable()) return; // sin la instalación local de Kokoro solo se prueba la validación
  const dir = mkdtempSync(join(tmpdir(), 'kokoro-'));
  const out = synthesizeKokoro('Hola, esto es una prueba.', join(dir, 'v.wav'), { voice: 'ef_dora' });
  assert.ok(existsSync(out) && statSync(out).size > 10000);
});

test('plantillas de fotos: promo, reel y motion arman un timeline válido sin captions pisados', async () => {
  const { buildTemplate, TEMPLATE_KINDS } = await import('../lib/templates.mjs');
  const { validateTimeline, totalDuration } = await import('../lib/timeline.mjs');
  assert.deepEqual(TEMPLATE_KINDS, ['promo', 'reel', 'motion']);
  const imgs = ['a.jpg', 'b.jpg', 'c.jpg'];
  const promo = buildTemplate('promo', { images: imgs, texts: ['Uno', 'Dos', 'Tres'], cta: 'Escribinos' });
  assert.deepEqual(validateTimeline(promo.timeline), []);
  assert.equal(promo.timeline.clips[1].transition.type, 'smoothleft');
  assert.equal(promo.timeline.clips[0].fx.zoom, 'in');
  assert.equal(promo.timeline.clips[1].fx.zoom, 'out');
  const caps = promo.timeline.captions;
  for (let i = 1; i < caps.length; i++) assert.ok(caps[i].start >= caps[i - 1].end, 'los textos no se pisan');
  assert.equal(caps.at(-1).style, 'cta');
  assert.ok(caps.at(-1).end <= totalDuration(promo.timeline));
  const reel = buildTemplate('reel', { images: [...imgs, 'd.jpg', 'e.jpg', 'f.jpg'] });
  assert.deepEqual(validateTimeline(reel.timeline), []);
  assert.equal(reel.timeline.clips[3].transition.type, 'whipleft');
  assert.equal(reel.timeline.clips[1].transition.type, 'cut');
  const motion = buildTemplate('motion', { images: ['a.jpg'], texts: ['Nuevo'] });
  assert.equal(motion.timeline.clips[0].duration, 6);
  assert.ok(motion.notes.some((n) => /fotos/i.test(n)));
});

test('plantillas: cantidades, nombres y rutas peligrosas se rechazan', async () => {
  const { buildTemplate } = await import('../lib/templates.mjs');
  assert.throws(() => buildTemplate('promo', { images: ['a.jpg'] }), /entre 2 y 8/);
  assert.throws(() => buildTemplate('motion', { images: ['a.jpg', 'b.jpg'] }), /entre 1 y 1/);
  assert.throws(() => buildTemplate('reel', { images: Array(13).fill('a.jpg') }), /entre 3 y 12/);
  assert.throws(() => buildTemplate('otra', { images: ['a.jpg'] }), /desconocida/);
  assert.throws(() => buildTemplate('promo', { images: ['a.jpg', "b'.jpg"] }), /comillas/);
});

test('láminas con la marca: contraste, formatos, avisos y límites del carrusel', async () => {
  const { contrastRatio, cardStyle, cardWarnings, cardAss, CARD_FORMATS, makeCarousel } = await import('../lib/cards.mjs');
  assert.equal(contrastRatio('#000000', '#ffffff'), 21);
  assert.ok(contrastRatio('#777777', '#888888') < 2);
  assert.deepEqual(Object.keys(CARD_FORMATS), ['feed', 'square', 'story']);
  assert.equal(CARD_FORMATS.feed.height, 1350);
  const st = cardStyle({ accentColor: '#E8456F', textColor: 'nope', font: "Ar'ial" });
  assert.equal(st.accent, '#E8456F');
  assert.equal(st.text, '#ffffff', 'un color inválido vuelve al valor por defecto');
  assert.equal(st.font, 'Arial', 'una tipografía con comillas se descarta');
  const flat = { ...cardStyle(), text: '#808080', bg: '#858585' };
  assert.ok(cardWarnings('Hola', { width: 1080, height: 1350, style: flat }).some((w) => /contraste/.test(w)));
  assert.ok(cardWarnings('', { width: 1080, height: 1350, style: cardStyle() }).some((w) => /vacío/.test(w)));
  assert.ok(cardWarnings('x'.repeat(60), { width: 1080, height: 1350, style: cardStyle() }).some((w) => /supera/.test(w)));
  assert.deepEqual(cardWarnings('Una *idea* clara', { width: 1080, height: 1350, style: cardStyle() }), []);
  const ass = cardAss('Una *idea* {\\fs999}', { width: 1080, height: 1350, style: cardStyle(), footer: '@marca', counter: '1/3' });
  assert.ok(!/\\fs999/.test(ass) && ass.includes('@marca') && ass.includes('1/3'), 'el texto no inyecta etiquetas de estilo');
  assert.throws(() => makeCarousel(['solo una'], 'x'), /entre 2 y 20/);
  assert.throws(() => makeCarousel(Array(21).fill('a'), 'x'), /entre 2 y 20/);
});

test('láminas: render real de una cita y de un carrusel con manifiesto', { skip: !ff, timeout: 120000 }, async () => {
  const { makeCard, makeCarousel } = await import('../lib/cards.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'cards-'));
  const one = makeCard(join(dir, 'q.png'), { text: 'Una *idea* por lámina', format: 'square', footer: '@marca' });
  assert.equal(one.width, 1080);
  assert.ok(existsSync(one.out) && statSync(one.out).size > 2000);
  const r = makeCarousel(['Uno *dos*', 'Tres'], join(dir, 'car'), { format: 'feed', footer: '@marca' });
  assert.equal(r.pieces.length, 2);
  assert.ok(existsSync(join(dir, 'car', '01.png')) && existsSync(join(dir, 'car', '02.png')));
  const m = JSON.parse(readFileSync(r.manifest, 'utf8'));
  assert.equal(m.slides[0].text, 'Uno dos');
  assert.ok(m.slides[1].textoAlternativo);
  assert.throws(() => makeCard(join(dir, 'x.png'), { text: 'a', format: 'otro' }), /formato desconocido/);
  assert.throws(() => makeCard(join(dir, 'x.png'), { text: ' ' }), /falta el texto/);
});
