// Legibilidad del texto en pantalla: mide el fondo de cada subtítulo en el video renderizado y avisa si es muy claro o muy cargado.
// Es una estimación (el texto quemado también entra en la medida): sirve para señalar dónde mirar, no para aprobar.
import { run } from './util.mjs';
import { probe } from './catalog.mjs';
import { safeBottom } from './profiles.mjs';
import { parseFrames } from './best.mjs';

export const LIMITS = { brightY: 185, busyEdge: 60 };

// Zona donde caen los subtítulos normales: franja justo encima de la zona segura inferior de la plataforma.
export function captionBand(width, height, platform) {
  const h = Math.round(height * 0.16);
  const bottom = Math.round(height * (1 - safeBottom(platform)));
  return { x: 0, y: Math.max(0, bottom - h), w: width, h };
}

// stats: { YAVG, edge } del fondo bajo cada subtítulo -> avisos.
export function judgeCaption(text, stats) {
  const w = [];
  if (stats.YAVG > LIMITS.brightY) w.push(`fondo muy claro (luma ${Math.round(stats.YAVG)}): el texto claro se lee mal; oscurecer el tramo o usar caja de fondo`);
  if (stats.edge > LIMITS.busyEdge) w.push(`fondo muy cargado de detalle (${Math.round(stats.edge)}): el texto compite con la imagen`);
  return w.map((m) => `«${String(text).slice(0, 30)}»: ${m}`);
}

function measure(path, at, band) {
  const crop = `crop=${band.w}:${band.h}:${band.x}:${band.y}`;
  const grab = (vf) => {
    const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file', '-ss', String(at), '-i', path, '-frames:v', '1', '-vf', `${vf},signalstats,metadata=mode=print:file=-`, '-f', 'null', '-']);
    if (r.status !== 0) throw new Error(`ffmpeg no pudo medir el fotograma en ${at} s: ${r.stderr.trim().split('\n').pop()}`);
    return parseFrames(r.stdout, ['YAVG'])[0]?.YAVG ?? 0;
  };
  return { YAVG: grab(crop), edge: grab(`${crop},edgedetect=low=0.1:high=0.3`) };
}

export function checkLegibility(videoPath, t) {
  const info = probe(videoPath);
  const band = captionBand(info.width, info.height, t.platform ?? 'reels');
  const warnings = [];
  for (const c of t.captions ?? []) {
    if (['title', 'price', 'cta'].includes(c.style)) continue; // los estilos especiales no van en la franja
    const at = Math.min((c.start + c.end) / 2, Math.max(0, info.duration - 0.1));
    warnings.push(...judgeCaption(c.text, measure(info.path, at, band)));
  }
  return warnings;
}
