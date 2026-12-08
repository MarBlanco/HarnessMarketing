// Color parejo entre tomas: mide brillo y saturación de cada clip (en baja resolución) y calcula una corrección suave hacia la mediana.
// Corrige brillo, saturación y un balance de blancos leve (hacia la mediana, con tope bajo para no romper el color de la marca).
import { run, round } from './util.mjs';
import { probe } from './catalog.mjs';
import { resolve } from 'node:path';

export function parseSignalstats(text) {
  const avg = (key) => {
    const v = [...String(text).matchAll(new RegExp(`lavfi\\.signalstats\\.${key}=([\\d.]+)`, 'g'))].map((m) => Number(m[1]));
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  return { y: avg('YAVG'), sat: avg('SATAVG'), u: avg('UAVG'), v: avg('VAVG') };
}

export function measureClip(c, baseDir = '.') {
  const path = probe(resolve(baseDir, c.src)).path;
  const seek = c.type === 'video' ? ['-ss', String(c.in), '-t', String(Math.min(2, Math.max(0.2, c.out - c.in)))] : ['-t', '1'];
  const r = run('ffmpeg', ['-hide_banner', '-protocol_whitelist', 'file', ...seek, '-i', path, '-vf', 'fps=4,scale=160:-2,signalstats,metadata=print:file=-', '-an', '-f', 'null', '-']);
  const m = parseSignalstats(r.stdout + r.stderr);
  if (m.y === null) throw new Error(`no se pudo medir ${c.id}`);
  return m;
}

const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Correcciones por clip: b (brillo, -0.12..0.12 de eq) y s (saturación, 0.8..1.25). Si el clip ya está cerca, no se toca.
export function matchPlan(measures) {
  const ty = median(measures.map((m) => m.y)), ts = median(measures.map((m) => m.sat));
  const tu = median(measures.map((m) => m.u ?? 128)), tv = median(measures.map((m) => m.v ?? 128));
  return measures.map((m) => {
    const b = clamp((ty - m.y) / 255, -0.12, 0.12);
    const s = m.sat > 1 ? clamp(ts / m.sat, 0.8, 1.25) : 1;
    // U alto = más azul, V alto = más rojo: se corre cada toma hacia la mediana (tope ±0.06)
    const wb = (d) => (Math.abs(d) < 2 ? 0 : round(clamp(d / 255, -0.06, 0.06), 3));
    const bl = wb((tu - (m.u ?? 128)) * 0.8), r = wb((tv - (m.v ?? 128)) * 0.8);
    return { r, bl, b: Math.abs(b) < 0.01 ? 0 : round(b, 3), s: Math.abs(s - 1) < 0.03 ? 1 : round(s, 3), medido: { y: round(m.y, 1), sat: round(m.sat, 1) }, objetivo: { y: round(ty, 1), sat: round(ts, 1) } };
  });
}

export function colorMatch(t, baseDir = '.') {
  const measures = t.clips.map((c) => measureClip(c, baseDir));
  const plan = matchPlan(measures);
  const out = structuredClone(t);
  out.clips.forEach((c, i) => { c.fx = { ...(c.fx ?? {}), match: { b: plan[i].b, s: plan[i].s, ...(plan[i].r ? { r: plan[i].r } : {}), ...(plan[i].bl ? { bl: plan[i].bl } : {}) } }; });
  return { timeline: out, plan };
}
