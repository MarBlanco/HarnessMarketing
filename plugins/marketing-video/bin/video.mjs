#!/usr/bin/env node
// marketing-video · línea de comandos. Sin dependencias; todo local y gratis (ffmpeg y ffprobe; whisper.cpp opcional).
// Por defecto NO ejecuta el render: imprime el comando para que una persona lo corra (o usar --run).
// Uso:
//   node bin/video.mjs catalog <archivos...> [--json]                 qué hay en cada archivo: duración, formato, silencios, cortes
//   node bin/video.mjs frames <archivo> --out <carpeta> [--every 2]    fotogramas de muestra para mirar
//   node bin/video.mjs transcribe <video> --out <archivo.srt> [--lang es]   usa whisper.cpp si está instalado
//   node bin/video.mjs captions from-script --text "<texto>" [--start 0] [--end 20] --out <captions.json>
//   node bin/video.mjs captions from-srt <archivo.srt> --out <captions.json>
//   node bin/video.mjs captions export <timeline.json> --format srt|vtt|ass --out <archivo> [--font Arial]
//   node bin/video.mjs timeline new --project <nombre> --platform reels|tiktok|shorts|stories|feed|horizontal --out <timeline.json>
//   node bin/video.mjs timeline validate <timeline.json>
//   node bin/video.mjs timeline stats <timeline.json>
//   node bin/video.mjs render <timeline.json> [--out salida.mp4] [--font Arial] [--run] [--final] [--width 720] [--threads 2]
//        por defecto liviano (720 px, 24 fps, 2 hilos, prioridad baja); --final = resolución del timeline
//   node bin/video.mjs qc <video> [--platform reels]
//   node bin/video.mjs sounds                                          efectos disponibles y dónde buscar música con licencia
//   node bin/video.mjs sfx <whoosh|pop|click|hit|riser> --out <archivo.wav>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { constants, setPriority } from 'node:os';
import { catalog, extractFrames } from '../lib/catalog.mjs';
import { checkCaptions, fromScript, parseSrt, toAss, toSrt, toVtt } from '../lib/captions.mjs';
import { qcVideo } from '../lib/qc.mjs';
import { buildRender, quoteForShell } from '../lib/render.mjs';
import { MUSIC_SOURCES, SFX, sfxFilter, sfxInput } from '../lib/sounds.mjs';
import { newTimeline, timelineStats, validateTimeline } from '../lib/timeline.mjs';
import { transcribe } from '../lib/transcribe.mjs';
import { hasBinary, safeLocalFile } from '../lib/util.mjs';

const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const flag = (n) => argv.includes(n);
const positional = (skip = 0) => {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { if (!['--json', '--run', '--final'].includes(argv[i])) i++; continue; }
    out.push(argv[i]);
  }
  return out.slice(skip);
};
const readJson = (p) => JSON.parse(readFileSync(safeLocalFile(p), 'utf8'));
const writeOut = (p, text) => { mkdirSync(dirname(resolve(p)), { recursive: true }); writeFileSync(p, text); };
const die = (m, code = 1) => { console.error(m); process.exit(code); };

async function main() {
  const [cmd, sub] = positional();
  if (!cmd) die('Uso: video.mjs <catalog|frames|transcribe|captions|timeline|render|qc|sounds|sfx> ... (ver el encabezado del archivo)', 2);
  if (['catalog', 'frames', 'render', 'qc', 'sfx'].includes(cmd) && !hasBinary('ffmpeg')) die('Falta ffmpeg (gratis, de código abierto): instalalo y volvé a intentar. Nada se ejecutó.', 2);

  if (cmd === 'catalog') {
    const files = positional(1);
    if (!files.length) die('Pasá al menos un archivo');
    const res = catalog(files);
    if (flag('--json')) return console.log(JSON.stringify(res, null, 2));
    for (const r of res) console.log(`${r.name}: ${r.kind} ${r.width ?? '?'}x${r.height ?? '?'} ${r.duration ?? '-'} s ${r.hasAudio ? 'con audio' : 'sin audio'}${r.scenes ? `; ${r.scenes.length} cambios de escena` : ''}${r.silences ? `; ${r.silences.length} silencios` : ''}`);
    return;
  }
  if (cmd === 'frames') {
    const [file] = positional(1);
    if (!file || !opt('--out')) die('Uso: frames <archivo> --out <carpeta>');
    return console.log(JSON.stringify(extractFrames(file, opt('--out'), { every: Number(opt('--every', 2)) })));
  }
  if (cmd === 'transcribe') {
    const [file] = positional(1);
    if (!file || !opt('--out')) die('Uso: transcribe <video> --out <archivo.srt>');
    let caps;
    try { caps = transcribe(file, { lang: opt('--lang', 'auto') }); } catch (e) { die(`${e.message}`, 3); }
    writeOut(opt('--out'), toSrt(caps));
    return console.log(`${caps.length} bloques -> ${opt('--out')}`);
  }
  if (cmd === 'captions') {
    if (sub === 'from-script') {
      const text = opt('--text');
      if (!text || !opt('--out')) die('Uso: captions from-script --text "<texto>" --out <captions.json>');
      const caps = fromScript(text, { start: Number(opt('--start', 0)), end: opt('--end') ? Number(opt('--end')) : undefined });
      writeOut(opt('--out'), JSON.stringify(caps, null, 2));
      return console.log(`${caps.length} bloques -> ${opt('--out')}`);
    }
    if (sub === 'from-srt') {
      const file = positional(2)[0];
      if (!file || !opt('--out')) die('Uso: captions from-srt <archivo.srt> --out <captions.json>');
      const caps = parseSrt(readFileSync(safeLocalFile(file), 'utf8'));
      writeOut(opt('--out'), JSON.stringify(caps, null, 2));
      return console.log(`${caps.length} bloques -> ${opt('--out')}`);
    }
    if (sub === 'export') {
      const file = positional(2)[0];
      const fmt = opt('--format', 'srt');
      if (!file || !opt('--out')) die('Uso: captions export <timeline.json> --format srt|vtt|ass --out <archivo>');
      const t = readJson(file);
      const w = checkCaptions(t.captions ?? []);
      writeOut(opt('--out'), fmt === 'ass' ? toAss(t.captions, { width: t.width, height: t.height, font: opt('--font', 'Arial') }) : fmt === 'vtt' ? toVtt(t.captions) : toSrt(t.captions));
      if (w.length) console.error(`Avisos de lectura:\n- ${w.join('\n- ')}`);
      return console.log(`${t.captions.length} bloques -> ${opt('--out')}`);
    }
    die('captions: from-script | from-srt | export');
  }
  if (cmd === 'timeline') {
    if (sub === 'new') {
      if (!opt('--out')) die('Uso: timeline new --project <nombre> --platform <p> --out <timeline.json>');
      writeOut(opt('--out'), JSON.stringify(newTimeline({ project: opt('--project'), platform: opt('--platform', 'reels') }), null, 2));
      return console.log(`creado ${opt('--out')}`);
    }
    const file = positional(2)[0];
    if (!file) die('Pasá el timeline.json');
    const t = readJson(file);
    if (sub === 'validate') {
      const errs = validateTimeline(t);
      if (errs.length) die(`${errs.length} error(es):\n- ${errs.join('\n- ')}`);
      return console.log('timeline válido');
    }
    if (sub === 'stats') {
      const errs = validateTimeline(t);
      if (errs.length) die(`timeline inválido:\n- ${errs.join('\n- ')}`);
      return console.log(JSON.stringify(timelineStats(t), null, 2));
    }
    die('timeline: new | validate | stats');
  }
  if (cmd === 'render') {
    const [file] = positional(1);
    if (!file) die('Pasá el timeline.json');
    const t = readJson(file);
    const errs = validateTimeline(t);
    if (errs.length) die(`timeline inválido:\n- ${errs.join('\n- ')}`);
    const baseDir = dirname(resolve(file));
    const out = opt('--out', `${basename(file).replace(/\.json$/i, '')}.mp4`);
    // Por defecto render liviano (720 px, 24 fps, 2 hilos, prioridad baja) para no saturar la PC; --final = resolución completa.
    const lite = flag('--final') ? null : { width: Number(opt('--width', 720)), fps: 24, threads: Number(opt('--threads', 2)) };
    const dims = lite ? { width: lite.width, height: Math.round((lite.width * t.height) / t.width / 2) * 2 } : { width: t.width, height: t.height };
    let ass = null;
    if (t.captions?.length) {
      ass = 'captions.ass';
      writeOut(resolve(baseDir, ass), toAss(t.captions, { width: dims.width, height: dims.height, font: opt('--font', 'Arial') }));
    }
    const r = buildRender(t, { baseDir, out, ass, lite });
    const line = `ffmpeg ${quoteForShell(r.args)}`;
    console.log(`Carpeta de trabajo: ${baseDir}\nDuración prevista: ${r.duration} s\n\n${line}\n`);
    if (flag('--run')) {
      const code = await new Promise((res) => {
        const c = spawn('ffmpeg', r.args, { cwd: baseDir, stdio: 'inherit' });
        try { setPriority(c.pid, constants.priority.PRIORITY_LOW); } catch { /* sin permiso: sigue con prioridad normal */ }
        c.on('close', (k) => res(k ?? 1));
        c.on('error', () => res(1));
      });
      if (code !== 0) die(`ffmpeg terminó con código ${code}`, code);
      console.log(`\nListo: ${resolve(baseDir, out)}. Falta: revisar el video completo, correr qc y la aprobación humana antes de publicar.`);
    } else console.log('No se ejecutó nada: corré el comando desde esa carpeta, o repetí con --run.');
    return;
  }
  if (cmd === 'qc') {
    const [file] = positional(1);
    if (!file) die('Pasá el video');
    const r = qcVideo(file, { platform: opt('--platform', 'reels') });
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === 'sounds') {
    console.log(JSON.stringify({ efectosSintetizados: Object.keys(SFX), dondeBuscarMusica: MUSIC_SOURCES }, null, 2));
    return;
  }
  if (cmd === 'sfx') {
    const kind = positional(1)[0];
    if (!kind || !opt('--out')) die('Uso: sfx <efecto> --out <archivo.wav>');
    const p = spawnSync('ffmpeg', ['-hide_banner', '-y', '-f', 'lavfi', '-i', sfxInput(kind), '-af', sfxFilter(kind), opt('--out')], { stdio: 'inherit' });
    if (p.status !== 0) die('ffmpeg falló', 1);
    return;
  }
  die(`comando desconocido: ${cmd}`, 2);
}

try { await main(); } catch (e) { die(`Error: ${e.message}`); }
