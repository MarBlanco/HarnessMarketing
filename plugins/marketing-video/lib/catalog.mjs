// Catálogo de material: qué hay en cada archivo (ffprobe), dónde hay silencios y cambios de escena (ffmpeg) y fotogramas de muestra.
// Todo local y gratis. Claude no "oye" ni "ve" el archivo: trabaja con estas mediciones y con los fotogramas que se le muestren.
import { basename, extname, join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { safeMediaFile, run, round } from './util.mjs';

const IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.bmp', '.gif', '.tif', '.tiff']);

export function parseProbe(json, path) {
  const v = json.streams?.find((s) => s.codec_type === 'video');
  const a = json.streams?.find((s) => s.codec_type === 'audio');
  const isImage = IMAGE_EXT.has(extname(path).toLowerCase()) && !a;
  const [n, d] = String(v?.r_frame_rate ?? '0/1').split('/').map(Number);
  const rot = Number(v?.tags?.rotate ?? v?.side_data_list?.find((x) => x.rotation !== undefined)?.rotation ?? 0);
  const swap = Math.abs(rot) === 90 || Math.abs(rot) === 270;
  const w = v?.width ?? null, h = v?.height ?? null;
  return {
    path,
    name: basename(path),
    kind: isImage ? 'image' : v ? 'video' : a ? 'audio' : 'desconocido',
    duration: isImage ? null : round(Number(json.format?.duration ?? v?.duration ?? a?.duration ?? 0), 3),
    width: swap ? h : w,
    height: swap ? w : h,
    fps: d ? round(n / d, 2) : null,
    hasAudio: Boolean(a),
    videoCodec: v?.codec_name ?? null,
    audioCodec: a?.codec_name ?? null,
    orientation: w && h ? ((swap ? h : w) >= (swap ? w : h) ? 'horizontal' : 'vertical') : null,
  };
}

// Formatos que leen otros archivos o recursos a través de ffmpeg: nunca se aceptan, aunque la extensión parezca un medio.
const FORBIDDEN_FORMATS = /(^|,)(hls|applehttp|concat|ffconcat|sdp|rtsp|dash|webvtt|srt|ass|lavfi|image2pipe)(,|$)/i;

export function probe(path) {
  const p = safeMediaFile(path);
  const r = run('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-print_format', 'json', '-show_format', '-show_streams', '-i', p]);
  if (r.status !== 0) throw new Error(`ffprobe falló: ${r.stderr.trim().split('\n').pop()}`);
  const json = JSON.parse(r.stdout);
  if (FORBIDDEN_FORMATS.test(json.format?.format_name ?? '')) throw new Error(`formato no admitido (${json.format.format_name}): podría leer otros archivos`);
  return parseProbe(json, p);
}

export function parseSilences(stderr) {
  const out = [];
  let start = null;
  for (const line of String(stderr).split(/\r?\n/)) {
    const s = line.match(/silence_start:\s*(-?[\d.]+)/);
    if (s) start = Math.max(0, Number(s[1]));
    const e = line.match(/silence_end:\s*([\d.]+)/);
    if (e && start !== null) { out.push({ start: round(start), end: round(Number(e[1])) }); start = null; }
  }
  return out;
}

export function parseScenes(stderr) {
  const out = [];
  for (const line of String(stderr).split(/\r?\n/)) {
    const m = line.match(/pts_time:([\d.]+)/);
    if (m && /Parsed_showinfo/.test(line)) out.push(round(Number(m[1])));
  }
  return out;
}

export function detectSilences(path, { noise = '-35dB', minDur = 0.5 } = {}) {
  const p = probe(path).path;
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-protocol_whitelist', 'file', '-i', p, '-vn', '-af', `silencedetect=n=${noise}:d=${minDur}`, '-f', 'null', '-']);
  return parseSilences(r.stderr);
}

export function detectScenes(path, { threshold = 0.3 } = {}) {
  const p = probe(path).path;
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-protocol_whitelist', 'file', '-i', p, '-an', '-vf', `select='gt(scene,${threshold})',showinfo`, '-f', 'null', '-']);
  return parseScenes(r.stderr);
}

// Fotogramas de muestra (uno cada `every` segundos) para que Claude los mire con su visión; devuelve el patrón de archivos.
export function extractFrames(path, outDir, { every = 2, maxFrames = 24, width = 480 } = {}) {
  const p = probe(path).path;
  mkdirSync(outDir, { recursive: true });
  const base = basename(p, extname(p)).replace(/[^\w-]+/g, '_');
  const pattern = join(outDir, `${base}_%03d.jpg`);
  const r = run('ffmpeg', ['-hide_banner', '-y', '-protocol_whitelist', 'file', '-i', p, '-vf', `fps=1/${every},scale=${width}:-2`, '-frames:v', String(maxFrames), '-q:v', '4', pattern]);
  if (r.status !== 0) throw new Error(`no se pudieron extraer fotogramas: ${r.stderr.trim().split('\n').pop()}`);
  return { pattern, every, maxFrames };
}

// Resumen para el asistente de edición: material, silencios y cortes naturales de cada archivo.
export function catalog(paths, opts = {}) {
  return paths.map((p) => {
    const info = probe(p);
    if (info.kind === 'video') {
      info.silences = info.hasAudio ? detectSilences(p, opts) : [];
      info.scenes = detectScenes(p, opts);
    }
    return info;
  });
}
