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
//   node bin/video.mjs timeline template <promo|reel|motion> --images a.jpg,b.jpg --out <timeline.json> [--texts "uno|dos"] [--cta "texto"] [--brand <id>]   plantilla desde fotos
//   node bin/video.mjs timeline validate <timeline.json>
//   node bin/video.mjs timeline stats <timeline.json>
//   node bin/video.mjs render <timeline.json> [--out salida.mp4] [--font Arial] [--run] [--final] [--width 720] [--threads 2]
//        por defecto liviano (720 px, 24 fps, 2 hilos, prioridad baja); --final = resolución del timeline
//   node bin/video.mjs timeline color-match <timeline.json> [--write]   iguala brillo y saturación entre tomas
//   node bin/video.mjs timeline style <timeline.json> --brand <id|brand.json> [--write]   aplica el estilo de video de la marca (solo lo no definido)
//   node bin/video.mjs timeline snap <timeline.json> --beats <beats.json> [--tol 0.3] [--write]   alinea los cortes al pulso
//   node bin/video.mjs timeline sfx-auto <timeline.json> [--write]     whoosh en transiciones y click en cortes secos
//   node bin/video.mjs beats <audio> --out <beats.json>                 detecta BPM y pulso de la música
//   node bin/video.mjs card --text "Una *idea*" --out <lamina.png> [--format feed|square|story] [--footer "@marca"] [--bg foto.jpg] [--brand <brand.json>]   lámina con la marca (cita, dato, aviso)
//   node bin/video.mjs carousel --texts "uno|dos|tres" --outdir <carpeta> [--brand <brand.json>]   carrusel de láminas numeradas con manifiesto
//   node bin/video.mjs cover <video> --out <portada.png> [--text "Velas *para regalar*"] [--candidates 3] [--at s] [--size 1080x1920]   portadas candidatas con título grande, palabra clave resaltada y zona del feed
//   node bin/video.mjs timeline hook <timeline.json> --text "otro gancho" [--src <video> --in <s>] --as <variante.json>   variante A/B del arranque
//   node bin/video.mjs publish-check <video> [--platform reels] [--timeline <tl.json>] [--cover <portada.png>] [--out checklist.md]   checklist de publicación: lo medido y lo que confirma una persona
//   node bin/video.mjs material-check <timeline.json>   cada clip existe y su tramo cabe en el crudo
//   node bin/video.mjs legibility <video.mp4> --timeline <timeline.json>   fondo de cada subtítulo: avisa si es muy claro o cargado
//   node bin/video.mjs registry add|metrics|report   qué gancho y portada llevó cada video publicado y cómo rindió (datos reales cargados a mano)
//   node bin/video.mjs best <video> [--len 3] [--n 3] [--json]   mejores tramos de un crudo por nitidez, movimiento y exposición
//   node bin/video.mjs sheet <video> --timeline <timeline.json> --out <hoja.png>   un fotograma por corte para revisar de una mirada
//   node bin/video.mjs qc <video> [--platform reels]
//   node bin/video.mjs tools                                           qué herramientas y filtros hay disponibles
//   node bin/video.mjs autocut <video> --out <salida.mp4> [--margin 0.2]  quita silencios y pausas (auto-editor, opcional)
//   node bin/video.mjs title --text "<texto>" [--subtitle ..] [--from #ff3d6e --to #ff9a4d --color #fff] [--seconds 3] --out <t.mp4> [--width 1080]  título/cierre animado (Remotion, opcional)
//   node bin/video.mjs voice --text "<locución>" --out <voz.wav> [--voice "<nombre>"] [--rate -10..10] | voice --engine kokoro --text ... --out ... [--voice ef_dora|em_alex|em_santa] [--speed 0.5..1.5] | voice --ranges <voz.wav> | voice --list   locución local con las voces de Windows (voz sintética)
//   node bin/video.mjs sounds                                          efectos disponibles y dónde buscar música con licencia
//   node bin/video.mjs sfx <whoosh|pop|click|hit|riser> --out <archivo.wav>
import { readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join, resolve } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { constants, setPriority } from 'node:os';
import { catalog, extractFrames, probe } from '../lib/catalog.mjs';
import { safeBottom } from '../lib/profiles.mjs';
import { checkCaptions, fromScript, parseSrt, toAss, toSrt, toVtt } from '../lib/captions.mjs';
import { qcVideo } from '../lib/qc.mjs';
import { fixLoudness } from '../lib/loudfix.mjs';
import { buildChecklist, checklistStatus, renderChecklist } from '../lib/publish.mjs';
import { buildRender, quoteForShell, RENDER_REV } from '../lib/render.mjs';
import { autoSfx, detectBeats, snapToBeats } from '../lib/beats.mjs';
import { colorMatch } from '../lib/color.mjs';
import { bestSegments } from '../lib/best.mjs';
import { CARD_FORMATS, makeCard, makeCarousel } from '../lib/cards.mjs';
import { makeCover, makeCoverAB } from '../lib/cover.mjs';
import { checkMaterial, infoFromDisk } from '../lib/material.mjs';
import { checkLegibility } from '../lib/legibility.mjs';
import { addEntry, addMetrics, emptyRegistry, METRICS, renderReport, report as registryReport } from '../lib/registry.mjs';
import { TEMPLATE_KINDS, buildTemplate } from '../lib/templates.mjs';
import { kokoroAvailable, listKokoroVoices, listVoices, speechRanges, synthesize, synthesizeKokoro } from '../lib/voice.mjs';
import { applyStyle, captionOpts, loadVideoStyle } from '../lib/style.mjs';
import { hookVariant } from '../lib/variants.mjs';
import { contactSheet } from '../lib/review.mjs';
import { MUSIC_SOURCES, SFX, sfxFilter, sfxInput } from '../lib/sounds.mjs';
import { clipDuration, newTimeline, timelineStats, validateTimeline } from '../lib/timeline.mjs';
import { findWhisper, transcribe } from '../lib/transcribe.mjs';
import { hasBinary, hasTool, round, safeLocalFile, safeMediaFile } from '../lib/util.mjs';
import { fileURLToPath } from 'node:url';

const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);
const flag = (n) => argv.includes(n);
const positional = (skip = 0) => {
  const out = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { if (!['--json', '--run', '--final', '--single', '--write', '--preview', '--no-loudfix'].includes(argv[i])) i++; continue; }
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
      writeOut(opt('--out'), fmt === 'ass' ? toAss(t.captions, { width: t.width, height: t.height, font: 'Arial', ...captionOpts(t, opt('--font')), safeBottom: safeBottom(t.platform) }) : fmt === 'vtt' ? toVtt(t.captions) : toSrt(t.captions));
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
    if (sub === 'template') {
      const kind = positional(2)[0];
      if (!kind || !opt('--images') || !opt('--out')) die('Uso: timeline template <' + TEMPLATE_KINDS.join('|') + '> --images a.jpg,b.jpg --out <timeline.json> [--project <nombre>] [--platform reels] [--texts "uno|dos"] [--cta "texto"] [--brand <id-del-cliente|brand.json>]');
      let r;
      try {
        r = buildTemplate(kind, { images: opt('--images').split(','), project: opt('--project', kind), platform: opt('--platform', 'reels'), texts: opt('--texts', '').split('|'), cta: opt('--cta') });
        if (opt('--brand')) {
          const b = loadVideoStyle(opt('--brand'));
          if (b.video) r.timeline = applyStyle(r.timeline, b.video).timeline;
          else r.notes.unshift(`la marca (${b.file}) no tiene bloque video: se dejó el estilo por defecto`);
        }
      } catch (x) { die(x.message); }
      writeOut(opt('--out'), JSON.stringify(r.timeline, null, 2));
      console.log(`plantilla ${kind} -> ${opt('--out')} (${r.timeline.clips.length} clips)\n- ` + r.notes.join('\n- '));
      return;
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
    const baseDir0 = dirname(resolve(file));
    const save = (tl) => { if (flag('--write')) { writeOut(resolve(file), JSON.stringify(tl, null, 2)); console.log(`guardado en ${file}`); } else console.log('(vista previa: agregá --write para guardar)'); };
    if (sub === 'color-match') {
      if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
      const errs = validateTimeline(t);
      if (errs.length) die(`timeline inválido:\n- ${errs.join('\n- ')}`);
      const { timeline, plan } = colorMatch(t, baseDir0);
      console.log(JSON.stringify(plan.map((p, i) => ({ clip: t.clips[i].id, ...p })), null, 2));
      return save(timeline);
    }
    if (sub === 'style') {
      if (!opt('--brand')) die('Uso: timeline style <timeline.json> --brand <id-del-cliente|ruta/brand.json> [--write]');
      let r;
      try { r = loadVideoStyle(opt('--brand')); } catch (x) { die(x.message); }
      if (!r.video) die(`la marca (${r.file}) no tiene bloque video: nada que aplicar`);
      let a;
      try { a = applyStyle(t, r.video); } catch (x) { die(x.message); }
      console.log(a.changes.length ? a.changes.join('\n') : 'sin cambios: la línea de tiempo ya define todo lo que el estilo fijaría');
      return save(a.timeline);
    }
    if (sub === 'snap') {
      if (!opt('--beats')) die('Uso: timeline snap <timeline.json> --beats <beats.json> [--tol 0.3] [--write]');
      const errs = validateTimeline(t);
      if (errs.length) die(`timeline inválido:\n- ${errs.join('\n- ')}`);
      const b = readJson(opt('--beats'));
      const { timeline, moves } = snapToBeats(t, b.beats, { tol: Number(opt('--tol', 0.3)), sourceDuration: (c) => { try { return probe(resolve(baseDir0, c.src)).duration ?? Infinity; } catch { return Infinity; } } });
      const after = validateTimeline(timeline);
      if (after.length) die(`el ajuste dejó un timeline inválido:\n- ${after.join('\n- ')}`);
      console.log(JSON.stringify({ bpm: b.bpm, cortesAjustados: moves.length, de: t.clips.length - 1, moves }, null, 2));
      return save(timeline);
    }
    if (sub === 'sfx-auto') {
      const { timeline, added } = autoSfx(t);
      console.log(`efectos agregados: ${added}`);
      return save(timeline);
    }
    if (sub === 'hook') {
      if (!opt('--as') || !(opt('--text') || opt('--src'))) die('Uso: timeline hook <timeline.json> --text "otro gancho" [--src <video> --in <s>] --as <variante.json>');
      const errs = validateTimeline(t);
      if (errs.length) die(`timeline inválido: ${errs.join('; ')}`);
      let v;
      try { v = hookVariant(t, { text: opt('--text'), src: opt('--src'), in: opt('--in') }); } catch (e) { die(e.message); }
      const after = validateTimeline(v);
      if (after.length) die(`la variante quedó inválida: ${after.join('; ')}`);
      writeOut(resolve(opt('--as')), JSON.stringify(v, null, 2));
      return console.log(`variante de gancho guardada en ${opt('--as')}. Renderizala aparte y compará retención entre las dos.`);
    }
    die('timeline: new | validate | stats | color-match | style | snap | sfx-auto | hook');
  }
  if (cmd === 'beats') {
    const [a] = positional(1);
    if (!a || !opt('--out')) die('Uso: beats <audio> --out <beats.json>');
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const r = detectBeats(a);
    writeOut(opt('--out'), JSON.stringify(r, null, 2));
    return console.log(`BPM estimado: ${r.bpm}; ${r.beats.length} pulsos en ${opt('--out')}. Es una estimación: revisala con música de pulso marcado.`);
  }
  if (cmd === 'sheet') {
    const [v] = positional(1);
    if (!v || !opt('--timeline') || !opt('--out')) die('Uso: sheet <video> --timeline <timeline.json> --out <hoja.png>');
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const t = readJson(opt('--timeline'));
    const pts = contactSheet(v, t, resolve(opt('--out')), { cols: Number(opt('--cols', 6)) });
    return console.log(`hoja de contacto: ${resolve(opt('--out'))}\n${pts.map((p, i) => `  ${i + 1}. ${p.label} (${p.at} s)`).join('\n')}`);
  }
  if (cmd === 'card' || cmd === 'carousel') {
    const usage = 'Uso: card --text "Una *idea* por lámina" --out <lamina.png> | carousel --texts "uno|dos|tres" (o --slides slides.json) --outdir <carpeta>  [--format feed|square|story] [--footer "@marca"] [--bg foto.jpg] [--brand <ruta/brand.json>]';
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const visual = opt('--brand') ? (readJson(opt('--brand')).visual ?? {}) : undefined;
    const common = { format: opt('--format', 'feed'), footer: opt('--footer'), background: opt('--bg'), visual };
    try {
      if (cmd === 'card') {
        if (!opt('--text') || !opt('--out')) die(usage);
        const r = makeCard(opt('--out'), { text: opt('--text'), ...common });
        console.log(`lámina: ${r.out} (${r.width}x${r.height})`);
        return r.avisos.forEach((a) => console.log(`aviso: ${a}`));
      }
      if (!opt('--outdir') || (!opt('--texts') && !opt('--slides'))) die(usage);
      const slides = opt('--slides') ? readJson(opt('--slides')) : opt('--texts').split('|');
      const r = makeCarousel(slides, opt('--outdir'), common);
      r.pieces.forEach((p) => { console.log(`lámina ${p.n}: ${p.file}`); p.avisos.forEach((a) => console.log(`  aviso: ${a}`)); });
      return console.log(`manifiesto: ${r.manifest}. Formatos: ${Object.keys(CARD_FORMATS).join(', ')}. Texto aprobado por una persona; nada se publica desde acá.`);
    } catch (x) { die(x.message); }
  }
  if (cmd === 'cover') {
    const [v] = positional(1);
    if (!v || !opt('--out')) die('Uso: cover <video> --out <portada.png> [--text "Velas *para regalar*"] [--text-b "Otro título" (prueba A/B)] [--candidates 3] [--at <s>] [--size 1080x1920] [--brand tenants/<id>/brand.json] [--font Arial]');
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const sz = (opt('--size') ?? '').match(/^([0-9]+)x([0-9]+)$/);
    if (opt('--size') && !sz) die('--size es ANCHOxALTO, por ejemplo 1080x1920');
    if (opt('--text-b')) {
      const ab = makeCoverAB(v, opt('--out'), { textA: opt('--text'), textB: opt('--text-b'), width: sz ? Number(sz[1]) : undefined, height: sz ? Number(sz[2]) : undefined, font: opt('--font', 'Arial'), visual: opt('--brand') ? (readJson(opt('--brand')).visual ?? {}) : undefined });
      for (const k of ['A', 'B']) console.log(`portada ${k}: ${ab[k].out} (fotograma a los ${ab[k].at} s, «${ab[k].texto}»)`);
      return ab.avisos.forEach((a) => console.log(`aviso: ${a}`));
    }
    const r = makeCover(v, opt('--out'), { width: sz ? Number(sz[1]) : undefined, height: sz ? Number(sz[2]) : undef ? Number(sz[1]) : undefined, height: sz ? Number(sz[2]) : undefined, text: opt('--text'), at: opt('--at') === undefined ? undefined : Number(opt('--at')), font: opt('--font', 'Arial'), candidates: Number(opt('--candidates', 1)), visual: opt('--brand') ? (readJson(opt('--brand')).visual ?? {}) : undefined });
    r.portadas.forEach((p) => console.log(`portada: ${p.out} (fotograma a los ${p.at} s${p.score !== undefined ? `, puntaje ${p.score}` : ''})`));
    return r.avisos.forEach((a) => console.log(`aviso: ${a}`));
  }
  if (cmd === 'material-check') {
    const [f] = positional(1);
    if (!f) die('Uso: material-check <timeline.json>');
    if (!hasBinary('ffprobe')) die('Falta ffprobe.', 2);
    const t = readJson(f);
    const errs = validateTimeline(t);
    if (errs.length) die(`timeline inválido: ${errs.join('; ')}`);
    const r = checkMaterial(t, infoFromDisk(dirname(resolve(f))));
    r.forEach((x) => console.log(`${x.nivel === 'falla' ? '[!]' : '[?]'} ${x.texto}`));
    console.log(r.length ? `${r.filter((x) => x.nivel === 'falla').length} falla(s), ${r.filter((x) => x.nivel === 'aviso').length} aviso(s).` : `Material en orden: ${t.clips.length} clip(s) existen y sus tramos caben en los crudos. Que cada plano diga lo que el guion pretende lo confirma una persona.`);
    process.exit(r.some((x) => x.nivel === 'falla') ? 1 : 0);
  }
  if (cmd === 'legibility') {
    const [v] = positional(1);
    if (!v || !opt('--timeline')) die('Uso: legibility <video.mp4> --timeline <timeline.json>');
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const w = checkLegibility(v, readJson(opt('--timeline')));
    w.forEach((x) => console.log(`[?] ${x}`));
    return console.log(w.length ? `${w.length} subtítulo(s) a revisar. Es una estimación sobre el video renderizado: mirá esos tramos.` : 'Sin avisos de legibilidad en la franja de subtítulos (estimación).');
  }
  if (cmd === 'registry') {
    const sub = positional(1)[0];
    const file = resolve(opt('--file', 'tenants/local/video/registry.json'));
    const reg = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : emptyRegistry();
    try {
      if (sub === 'add') {
        addEntry(reg, { id: opt('--id'), video: opt('--video'), platform: opt('--platform'), hookText: opt('--hook'), hookType: opt('--hook-type'), cover: opt('--cover'), coverVariant: opt('--variant'), published: opt('--published'), note: opt('--note') });
        writeOut(file, JSON.stringify(reg, null, 2));
        return console.log(`registrado ${opt('--id')} en ${file}`);
      }
      if (sub === 'metrics') {
        addMetrics(reg, opt('--id'), { date: opt('--date'), ...Object.fromEntries(METRICS.map((k) => [k, opt(`--${k}`)]).filter(([, v]) => v !== undefined)) });
        writeOut(file, JSON.stringify(reg, null, 2));
        return console.log(`métricas cargadas para ${opt('--id')}`);
      }
      if (sub === 'report') { const by = opt('--by', 'hook'); return console.log(renderReport(registryReport(reg, by), by)); }
    } catch (e) { die(e.message); }
    die('Uso: registry add --id x --video v.mp4 --hook "texto" --hook-type pregunta --cover p.png --variant A --published AAAA-MM-DD | registry metrics --id x --date AAAA-MM-DD --views N [--likes --comments --shares --saves --avgWatchSeconds --retention3s] | registry report [--by hook|cover] [--file ruta]');
  }
  if (cmd === 'best') {
    const [v] = positional(1);
    if (!v) die('Uso: best <video> [--len 3] [--n 3]');
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const r = bestSegments(v, { len: Number(opt('--len', 3)), n: Number(opt('--n', 3)) });
    if (flag('--json')) return console.log(JSON.stringify(r, null, 2));
    console.log(`${basename(v)}: ${r.duration} s; mejores tramos de ${r.len} s (puntaje 0 a 1; es una ayuda para elegir, mirá el tramo antes de usarlo):`);
    return r.top.forEach((w, i) => console.log(`  ${i + 1}. in ${w.start} out ${w.end}  puntaje ${w.score} (nitidez ${w.sharp}, movimiento ${w.motion}, exposición ${w.expo}${w.cut ? ', corte brusco' : ''})`));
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
    const preview = flag('--preview'); // vista previa: muy baja calidad para decidir antes del render real
    const lite = flag('--final') ? null : preview ? { width: 360, fps: 15, threads: 2, crf: 35 } : { width: Number(opt('--width', 720)), fps: Number(opt('--fps', 24)), threads: Number(opt('--threads', 2)), crf: Number(opt('--crf', 28)) };
    const dims = lite ? { width: lite.width, height: Math.round((lite.width * t.height) / t.width / 2) * 2 } : { width: t.width, height: t.height };
    let ass = null;
    if (t.captions?.length) {
      ass = 'captions.ass';
      writeOut(resolve(baseDir, ass), toAss(t.captions, { width: dims.width, height: dims.height, font: 'Arial', ...captionOpts(t, opt('--font')), safeBottom: safeBottom(t.platform) }));
    }
    // Render por etapas (por defecto): cada clip se procesa solo, en su propio ffmpeg, a un archivo intermedio; luego se unen con
    // las transiciones. Así nunca hay 14 tomas HEVC abiertas a la vez (se agotaba la memoria). --single = un solo ffmpeg.
    // si el volumen final queda lejos del objetivo (audio escaso), se corrige regrabando solo el audio
    const tuneLoudness = async (file, tl) => {
      if (flag('--no-loudfix')) return;
      try {
        const { final, pasos } = fixLoudness(file, { target: tl.audio?.loudness ?? -14 });
        if (pasos.length) console.log(`volumen corregido: ${pasos.map((p) => `${p.antes} -> ${p.despues} LUFS (${p.ganancia > 0 ? '+' : ''}${p.ganancia} dB)`).join('; ')}; pico real ${final?.truePeak} dBTP`);
      } catch (e) { console.log(`aviso: no se pudo corregir el volumen (${e.message})`); }
    };
    const runFfmpeg = (args) => new Promise((res) => {
      const c = spawn('ffmpeg', args, { cwd: baseDir, stdio: 'inherit' });
      try { setPriority(c.pid, constants.priority.PRIORITY_LOW); } catch { /* sin permiso: sigue con prioridad normal */ }
      c.on('close', (k) => res(k ?? 1));
      c.on('error', () => res(1));
    });
    if (flag('--single')) {
      const r = buildRender(t, { baseDir, out, ass, lite });
      console.log(`Carpeta de trabajo: ${baseDir}\nDuración prevista: ${r.duration} s\n\nffmpeg ${quoteForShell(r.args)}\n`);
      if (!flag('--run')) return console.log('No se ejecutó nada: corré el comando desde esa carpeta, o repetí con --run.');
      const code = await runFfmpeg(r.args);
      if (code !== 0) die(`ffmpeg terminó con código ${code}`, code);
      await tuneLoudness(resolve(baseDir, out), t);
      return console.log(`\nListo: ${resolve(baseDir, out)}. Falta: revisar el video completo, correr qc y la aprobación humana antes de publicar.`);
    }
    const segDir = resolve(baseDir, '.seg');
    const fpsV = lite?.fps ?? t.fps;
    const segs = t.clips.map((c, k) => {
      const one = { ...t, clips: [{ ...c, transition: undefined }], captions: [], audio: { music: null, sfx: [] } };
      const key = createHash('sha1').update(JSON.stringify([RENDER_REV, c, dims, fpsV])).digest('hex').slice(0, 10);
      const final = join(segDir, `${String(k + 1).padStart(2, '0')}-${key}.mp4`);
      const tmp = `${final}.tmp.mp4`;
      return { final, tmp, r: buildRender(one, { baseDir, out: tmp, lite, segment: true }) };
    });
    const t2 = { ...t, clips: t.clips.map((c, k) => ({ id: c.id, type: 'video', src: segs[k].final, in: 0, out: round(clipDuration(c)), mute: true, fx: {}, ...(c.transition ? { transition: c.transition } : {}) })) };
    console.log(`Carpeta de trabajo: ${baseDir}\nEtapa 1: ${segs.length} clips, uno por vez. Etapa 2: unión, subtítulos y sonido. Duración prevista: ${round(t2.clips.reduce((a, c) => a + c.out, 0))} s (sin solapes).`);
    if (!flag('--run')) {
      segs.forEach((g, k) => console.log(`\n# clip ${k + 1}\nffmpeg ${quoteForShell(g.r.args)}`));
      return console.log('\nNo se ejecutó nada. La etapa 2 se arma al correr con --run (necesita los intermedios).');
    }
    mkdirSync(segDir, { recursive: true });
    for (const [k, g] of segs.entries()) {
      if (existsSync(g.final) && statSync(g.final).size > 0) { console.log(`clip ${k + 1}/${segs.length}: ya estaba hecho`); continue; }
      console.log(`clip ${k + 1}/${segs.length}...`);
      const code = await runFfmpeg(g.r.args);
      if (code !== 0) die(`ffmpeg falló en el clip ${k + 1} (código ${code})`, code);
      renameSync(g.tmp, g.final);
    }
    // etapa 2: los intermedios ya tienen el tamaño final, así que no se vuelve a escalar ni a aplicar efectos
    const r2 = buildRender(t2, { baseDir, out, ass, lite: lite ? { ...lite } : { width: t.width, fps: t.fps, threads: 2, crf: 20 } });
    console.log('uniendo...');
    const code2 = await runFfmpeg(r2.args);
    if (code2 !== 0) die(`ffmpeg falló al unir (código ${code2})`, code2);
    await tuneLoudness(resolve(baseDir, out), t);
    console.log(`\nListo: ${resolve(baseDir, out)}. Falta: revisar el video completo, correr qc y la aprobación humana antes de publicar.`);
    return;
  }
  if (cmd === 'qc') {
    const [file] = positional(1);
    if (!file) die('Pasá el video');
    const r = qcVideo(file, { platform: opt('--platform', 'reels') });
    console.log(JSON.stringify(r, null, 2));
    process.exit(r.ok ? 0 : 1);
  }
  if (cmd === 'publish-check') {
    const [file] = positional(1);
    if (!file) die('Uso: publish-check <video> [--platform reels] [--timeline <timeline.json>] [--cover <portada.png>] [--out checklist.md] [--json]');
    if (!hasBinary('ffmpeg')) die('Falta ffmpeg.', 2);
    const platform = opt('--platform', 'reels');
    const qc = qcVideo(file, { platform });
    let cover = null;
    if (opt('--cover')) {
      const cp = resolve(opt('--cover'));
      if (!existsSync(cp)) cover = { exists: false, path: cp };
      else { const ci = probe(cp); cover = { exists: true, path: cp, width: ci.width, height: ci.height }; }
    }
    const items = buildChecklist({ qc, platform, timeline: opt('--timeline') ? readJson(opt('--timeline')) : null, cover });
    const st = checklistStatus(items);
    const text = flag('--json') ? JSON.stringify({ estado: st, items }, null, 2) : renderChecklist(items, { platform, video: basename(file) });
    if (opt('--out')) writeOut(resolve(opt('--out')), `${text}
`);
    console.log(text);
    process.exit(st.listo ? 0 : 1);
  }
  if (cmd === 'tools') {
    const filters = hasBinary('ffmpeg') ? spawnSync('ffmpeg', ['-hide_banner', '-filters'], { encoding: 'utf8' }).stdout : '';
    const need = ['xfade', 'gblur', 'deshake', 'vidstabdetect', 'lut3d', 'gradients', 'afftdn', 'rgbashift', 'alimiter', 'sidechaincompress', 'minterpolate'];
    const rem = join(dirname(fileURLToPath(import.meta.url)), '..', 'remotion');
    console.log(JSON.stringify({
      ffmpeg: hasBinary('ffmpeg'),
      filtros: Object.fromEntries(need.map((n) => [n, filters.includes(` ${n} `)])),
      whisperCpp: findWhisper() !== null,
      autoEditor: hasTool('auto-editor', ['--version']),
      remotion: existsSync(join(rem, 'node_modules', '.bin')),
      nota: 'autoEditor y remotion son opcionales; sin ellos el resto funciona igual. Licencia de Remotion: gratis para personas y empresas de hasta 3 empleados (ver docs/VIDEO.md).',
    }, null, 2));
    return;
  }
  if (cmd === 'autocut') {
    const inp = positional(1)[0];
    if (!inp || !opt('--out')) die('Uso: autocut <video> --out <salida.mp4> [--margin 0.2]');
    if (!hasTool('auto-editor', ['--version'])) die('Falta auto-editor (gratis, Unlicense): pip install auto-editor. Nada se ejecutó.', 2);
    const src = safeMediaFile(inp);
    const c = spawn('auto-editor', [src, '--edit', 'audio:threshold=4%', '--margin', `${opt('--margin', '0.2')}sec`, '-o', opt('--out')], { stdio: 'inherit' });
    try { setPriority(c.pid, constants.priority.PRIORITY_LOW); } catch { /* sin permiso */ }
    const code = await new Promise((res) => { c.on('close', (k) => res(k ?? 1)); c.on('error', () => res(1)); });
    if (code !== 0) die(`auto-editor terminó con código ${code}`, code);
    return console.log(`Listo: ${resolve(opt('--out'))}. Revisá que no haya cortado palabras.`);
  }
  if (cmd === 'title') {
    const text = opt('--text');
    if (!text || !opt('--out')) die('Uso: title --text "<texto>" [--subtitle ..] [--seconds 3] --out <titulo.mp4>');
    const rem = join(dirname(fileURLToPath(import.meta.url)), '..', 'remotion');
    if (!existsSync(join(rem, 'node_modules', '.bin'))) die(`Remotion no está instalado (opcional, gratis para personas y empresas de hasta 3 empleados). Instalalo con: cd "${rem}" ; npm install remotion @remotion/cli react react-dom typescript @types/react`, 2);
    const seconds = Math.min(10, Math.max(0.5, Number(opt('--seconds', '3')) || 3));
    const width = Number(opt('--width', '1080')) || 1080;
    // Remotion exige un alto entero: solo escalas que dan medidas exactas (1080, 810, 540 o 270 de ancho)
    const scale = [1, 0.75, 0.5, 0.25].reduce((b, x) => (Math.abs(x * 1080 - width) < Math.abs(b * 1080 - width) ? x : b), 1);
    const props = { text, subtitle: opt('--subtitle', ''), from: opt('--from', '#ff3d6e'), to: opt('--to', '#ff9a4d'), color: opt('--color', '#ffffff'), frames: Math.round(seconds * 30) };
    const propsFile = join(rem, 'out', 'props.json');
    mkdirSync(dirname(propsFile), { recursive: true });
    writeFileSync(propsFile, JSON.stringify(props));
    const bin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
    const qa = (p) => (process.platform === 'win32' ? '"' + p + '"' : p); // con shell en Windows, una ruta con espacios necesita comillas
    const c = spawn(bin, ['remotion', 'render', 'src/index.ts', 'TitleCard', qa(resolve(opt('--out'))), '--props=out/props.json', '--concurrency=1', `--scale=${scale}`], { cwd: rem, stdio: 'inherit', shell: process.platform === 'win32' });
    try { setPriority(c.pid, constants.priority.PRIORITY_LOW); } catch { /* sin permiso */ }
    const code = await new Promise((res) => { c.on('close', (k) => res(k ?? 1)); c.on('error', () => res(1)); });
    if (code !== 0) die(`remotion terminó con código ${code}`, code);
    return console.log(`Listo: ${resolve(opt('--out'))}. Sumalo al timeline como un clip de video (sin audio).`);
  }
  if (cmd === 'voice') {
    try {
      if (opt('--ranges')) return console.log(JSON.stringify({ speech: speechRanges(opt('--ranges')) }));
      const kok = opt('--engine', 'windows') === 'kokoro';
      if (flag('--list')) return console.log(JSON.stringify(kok ? listKokoroVoices() : listVoices(), null, 2));
      if (!opt('--text') || !opt('--out')) die('Uso: voice --text "<locución>" --out <voz.wav> [--voice "Microsoft Sabina Desktop"] [--rate -10..10] | voice --list');
      const file = kok ? synthesizeKokoro(opt('--text'), opt('--out'), { voice: opt('--voice', 'ef_dora'), speed: Number(opt('--speed', 1)) }) : synthesize(opt('--text'), opt('--out'), { voice: opt('--voice'), rate: Number(opt('--rate', 0)) });
      let dur = '';
      try { dur = ` (${round(probe(file).duration, 1)} s)`; } catch { /* sin ffprobe */ }
      return console.log(`locución sintética -> ${file}${dur}. Agregala al timeline como audio.voiceover { src, synthetic: true }; es voz sintética: rotulala al publicar.`);
    } catch (x) { die(x.message); }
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
