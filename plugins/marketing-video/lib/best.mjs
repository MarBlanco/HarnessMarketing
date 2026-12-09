// Mejor tramo de un crudo: puntúa ventanas de N segundos por nitidez, movimiento moderado, buena exposición y ausencia de cortes bruscos.
// Todo local con ffmpeg (baja resolución, 4 cuadros por segundo). Es una ayuda para elegir: la decisión final la toma una persona.
import { run, round } from './util.mjs';
import { probe } from './catalog.mjs';

export const SAMPLE_FPS = 4;

// Lee los bloques «frame:N pts_time:T» de metadata=print y devuelve una fila por cuadro con las claves pedidas.
export function parseFrames(text, keys) {
  const rows = [];
  let cur = null;
  for (const line of String(text).split(/\r?\n/)) {
    const f = line.match(/pts_time:([\d.]+)/);
    if (f) { cur = { t: Number(f[1]) }; rows.push(cur); continue; }
    if (!cur) continue;
    for (const k of keys) {
      const prefix = `lavfi.signalstats.${k}=`;
      if (line.startsWith(prefix)) cur[k] = Number(line.slice(prefix.length));
    }
  }
  return rows;
}

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0; };

// frames: [{ t, YAVG, YDIF, edge }] a SAMPLE_FPS. Devuelve ventanas [{ start, end, score, sharp, motion, expo, cut }] cada medio segundo.
export function scoreWindows(frames, len, { step = 0.5 } = {}) {
  if (!frames.length) return [];
  const T = frames[frames.length - 1].t + 1 / SAMPLE_FPS;
  if (len > T) return [];
  const wins = [];
  for (let s = 0; s + len <= T + 1e-9; s += step) {
    const fr = frames.filter((f) => f.t >= s && f.t < s + len);
    if (fr.length < 2) continue;
    wins.push({
      start: round(s, 2), end: round(s + len, 2),
      edge: mean(fr.map((f) => f.edge ?? 0)),
      motion: mean(fr.map((f) => f.YDIF ?? 0)),
      expo: fr.filter((f) => f.YAVG >= 35 && f.YAVG <= 225).length / fr.length,
      cut: Math.max(...fr.map((f) => f.YDIF ?? 0)) > 45,
    });
  }
  if (!wins.length) return [];
  const maxEdge = Math.max(...wins.map((w) => w.edge)) || 1;
  const ref = median(wins.map((w) => w.motion));
  return wins.map((w) => {
    const sharp = w.edge / maxEdge;
    // movimiento: ni quieto ni tan brusco que se vea borroso; cerca de la mediana del propio crudo puntúa más
    const motion = 1 - Math.min(1, Math.abs(Math.log((w.motion + 0.5) / (ref + 0.5))));
    const score = (0.5 * sharp + 0.25 * motion + 0.25 * w.expo) * (w.cut ? 0.6 : 1);
    return { start: w.start, end: w.end, score: round(score, 3), sharp: round(sharp, 3), motion: round(motion, 3), expo: round(w.expo, 3), cut: w.cut };
  });
}

// Mejores n ventanas sin solaparse (voraz por puntaje).
export function pickTop(windows, n = 3) {
  const out = [];
  for (const w of [...windows].sort((a, b) => b.score - a.score)) {
    if (out.length >= n) break;
    if (out.every((o) => w.start >= o.end - 1e-9 || w.end <= o.start + 1e-9)) out.push(w);
  }
  return out.sort((a, b) => a.start - b.start);
}

function sample(path, vf) {
  const r = run('ffmpeg', ['-hide_banner', '-protocol_whitelist', 'file', '-i', path, '-vf', `fps=${SAMPLE_FPS},scale=160:-2,${vf},metadata=print:file=-`, '-an', '-f', 'null', '-']);
  return r.stdout + r.stderr;
}

// Candidatos de portada: fotogramas con sujeto grande en el centro (bordes del recorte central), color vivo, buena exposición y sin movimiento brusco.
// frames: [{ t, YAVG, SATAVG, YDIF, edge }] a SAMPLE_FPS. Devuelve los mejores n separados al menos minGap segundos.
export function scoreCoverFrames(frames, { n = 3, minGap = 1.5 } = {}) {
  if (!frames.length) return [];
  const maxEdge = Math.max(...frames.map((f) => f.edge ?? 0)) || 1;
  const maxSat = Math.max(...frames.map((f) => f.SATAVG ?? 0)) || 1;
  const scored = frames.map((f) => {
    const expo = f.YAVG >= 45 && f.YAVG <= 215 ? 1 : 0;
    const calm = 1 - Math.min(1, (f.YDIF ?? 0) / 10);
    const score = 0.4 * ((f.edge ?? 0) / maxEdge) + 0.25 * ((f.SATAVG ?? 0) / maxSat) + 0.2 * expo + 0.15 * calm;
    return { at: round(f.t, 2), score: round(score, 3), nitidez: round((f.edge ?? 0) / maxEdge, 3), color: round((f.SATAVG ?? 0) / maxSat, 3) };
  });
  const out = [];
  for (const s of scored.sort((a, b) => b.score - a.score)) {
    if (out.length >= n) break;
    if (out.every((o) => Math.abs(o.at - s.at) >= minGap)) out.push(s);
  }
  return out;
}

export function coverCandidates(src, { n = 3 } = {}) {
  const path = probe(src).path;
  const a = parseFrames(sample(path, 'signalstats'), ['YAVG', 'SATAVG', 'YDIF']);
  const b = parseFrames(sample(path, 'crop=iw/2:ih/2,edgedetect=low=0.1:high=0.3,signalstats'), ['YAVG']);
  const frames = a.map((f, i) => ({ ...f, edge: b[i]?.YAVG ?? 0 }));
  return scoreCoverFrames(frames, { n });
}

export function bestSegments(src, { len = 3, n = 3 } = {}) {
  const path = probe(src).path;
  const a = parseFrames(sample(path, 'signalstats'), ['YAVG', 'YDIF']);
  const b = parseFrames(sample(path, 'edgedetect=low=0.1:high=0.3,signalstats'), ['YAVG']);
  const frames = a.map((f, i) => ({ ...f, edge: b[i]?.YAVG ?? 0 }));
  const windows = scoreWindows(frames, len);
  if (!windows.length) throw new Error(`el crudo dura menos que ${len} s o no se pudo medir`);
  return { duration: round(frames[frames.length - 1].t + 1 / SAMPLE_FPS, 2), len, top: pickTop(windows, n) };
}
