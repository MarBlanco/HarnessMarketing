// Detección de pulso (beats) y alineación de cortes. Todo local: decodifica el audio con ffmpeg y lo analiza en JS puro.
// Es una estimación (energía + autocorrelación): sirve bien con música de pulso marcado y mal con ambiente sin ritmo.
import { spawnSync } from 'node:child_process';
import { clipDuration } from './timeline.mjs';
import { probe } from './catalog.mjs';
import { round } from './util.mjs';

const SR = 11025;
const HOP = 256; // ~23 ms por paso

function decode(path) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-protocol_whitelist', 'file', '-i', path, '-vn', '-ac', '1', '-ar', String(SR), '-f', 'f32le', '-'], { maxBuffer: 512 * 1024 * 1024 });
  if (r.error || r.status !== 0) throw new Error('ffmpeg no pudo leer el audio');
  const b = r.stdout;
  return new Float32Array(b.buffer, b.byteOffset, Math.floor(b.length / 4));
}

// Fuerza de ataque por paso: sube de golpe donde hay un golpe de ritmo.
export function onsetStrength(samples) {
  const n = Math.floor(samples.length / HOP);
  const env = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * HOP; j < (i + 1) * HOP; j++) s += samples[j] * samples[j];
    env[i] = Math.log1p(1000 * Math.sqrt(s / HOP));
  }
  const on = new Float64Array(n);
  for (let i = 1; i < n; i++) on[i] = Math.max(0, env[i] - env[i - 1]);
  return on;
}

// BPM por autocorrelación (60–180) y rejilla de beats con la fase que mejor encaja con los ataques.
export function beatsFromOnsets(on, { minBpm = 60, maxBpm = 180 } = {}) {
  // suavizado de 3 pasos: tolera que un golpe caiga entre dos cuadros de análisis
  const raw = on;
  on = raw.map((v, i) => 0.25 * (raw[i - 1] ?? 0) + 0.5 * v + 0.25 * (raw[i + 1] ?? 0));
  const step = HOP / SR;
  const lagMin = Math.floor(60 / maxBpm / step), lagMax = Math.ceil(60 / minBpm / step);
  let bestLag = lagMin, bestScore = -1;
  for (let lag = lagMin; lag <= lagMax; lag++) {
    let sc = 0;
    for (let i = lag; i < on.length; i++) sc += on[i] * on[i - lag];
    sc /= on.length - lag;
    if (sc > bestScore) { bestScore = sc; bestLag = lag; }
  }
  // error de octava: si el doble de rápido puntúa casi igual, el pulso real es ese (60 vs 120 BPM)
  const scoreAt = (lag) => { let sc = 0; for (let i = lag; i < on.length; i++) sc += on[i] * on[i - lag]; return sc / (on.length - lag); };
  const h0 = Math.round(bestLag / 2);
  let half = h0, hs = -1;
  for (const l of [h0 - 1, h0, h0 + 1]) { const v = scoreAt(l); if (v > hs) { hs = v; half = l; } }
  if (half >= lagMin - 2 && 60 / (half * step) <= maxBpm + 5 && hs >= 0.6 * bestScore) bestLag = half;
  // interpolación parabólica del pico: el período real cae entre dos pasos enteros
  const [pa, pb, pc] = [scoreAt(bestLag - 1), scoreAt(bestLag), scoreAt(bestLag + 1)];
  const den = pa - 2 * pb + pc;
  const frac = den < 0 ? Math.max(-0.5, Math.min(0.5, (0.5 * (pa - pc)) / den)) : 0;
  const period = (bestLag + frac) * step;
  let bestPhase = 0, bestFit = -1;
  for (let p = 0; p < Math.ceil(bestLag + frac); p++) {
    let fit = 0;
    const pl = bestLag + frac; // paso exacto (no entero) para que la fase no se corra
    for (let x = p; Math.round(x) < on.length; x += pl) fit += on[Math.round(x)];
    if (fit > bestFit) { bestFit = fit; bestPhase = p; }
  }
  const dur = on.length * step;
  const beats = [];
  for (let t = bestPhase * step; t < dur; t += period) beats.push(round(t, 3));
  return { bpm: round(60 / period, 1), beats };
}

export function detectBeats(audioPath) {
  const path = probe(audioPath).path;
  const on = onsetStrength(decode(path));
  if (on.length < 100) throw new Error('audio demasiado corto para detectar el pulso');
  return beatsFromOnsets(on);
}

// Inicio de cada clip en el video final (las transiciones solapan).
export function clipStarts(t) {
  let start = 0;
  return t.clips.map((c, k) => {
    const d = clipDuration(c);
    const tr = c.transition;
    if (k > 0 && tr && tr.type !== 'cut') start -= Math.min(tr.dur ?? 0.4, d);
    const s0 = start;
    start += d;
    return { s0, d, end: start };
  });
}

// Ajusta la duración de cada clip (hasta ±tol s) para que el siguiente corte caiga en un beat. Mueve subtítulos y efectos con él.
// No toca clips con rampa o congelado (su duración ya es una decisión de edición). Devuelve una copia y el detalle.
export function snapToBeats(t, beats, { tol = 0.3, minClip = 0.8, sourceDuration = (c) => { try { return probe(c.src).duration; } catch { return Infinity; } } } = {}) {
  const out = structuredClone(t);
  const oldStarts = clipStarts(t);
  const moves = [];
  for (let k = 1; k < out.clips.length; k++) {
    const cur = clipStarts(out);
    const prev = out.clips[k - 1];
    const tr = out.clips[k].transition;
    const target = cur[k].s0;
    let best = null;
    for (const b of beats) if (best === null || Math.abs(b - target) < Math.abs(best - target)) best = b;
    if (best === null) continue;
    const delta = best - target;
    if (Math.abs(delta) < 0.02 || Math.abs(delta) > tol || prev.ramp || prev.hold) continue;
    if (clipDuration(prev) + delta < minClip) continue;
    if (prev.type === 'image') prev.duration = round(prev.duration + delta);
    else {
      const newOut = round(prev.out + delta * (prev.speed ?? 1));
      if (newOut > (sourceDuration(prev) ?? Infinity)) continue;
      prev.out = newOut;
    }
    moves.push({ corte: k, de: round(target), a: round(best), ajuste: round(delta), transicion: tr?.type ?? 'cut' });
  }
  const newStarts = clipStarts(out);
  // Mapa lineal por tramos del tiempo viejo al nuevo (subtítulos y efectos acompañan al clip en que caen).
  const map = (x) => {
    for (let k = 0; k < oldStarts.length; k++) {
      const o = oldStarts[k];
      if (x < o.end || k === oldStarts.length - 1) return round(newStarts[k].s0 + (x - o.s0) * (newStarts[k].d / o.d));
    }
    return x;
  };
  out.captions = (out.captions ?? []).map((c) => ({ ...c, start: map(c.start), end: map(c.end), words: c.words?.map((w) => ({ ...w, start: map(w.start), end: map(w.end) })) }));
  if (out.audio?.sfx) out.audio.sfx = out.audio.sfx.map((s) => ({ ...s, at: Math.max(0, map(s.at)) }));
  return { timeline: out, moves };
}

// Efectos de sonido automáticos en cada corte: whoosh antes de una transición, click en un corte seco. No pisa los que ya hay a menos de 0,15 s.
export function autoSfx(t, { whoosh = 'whoosh', cut = 'click' } = {}) {
  const out = structuredClone(t);
  out.audio = out.audio ?? { music: null, sfx: [], loudness: -14 };
  out.audio.sfx = out.audio.sfx ?? [];
  const starts = clipStarts(out);
  let added = 0;
  for (let k = 1; k < out.clips.length; k++) {
    const tr = out.clips[k].transition;
    const at = Math.max(0, round(starts[k].s0 - (tr && tr.type !== 'cut' ? 0.05 : 0)));
    if (out.audio.sfx.some((s) => Math.abs(s.at - at) < 0.15)) continue;
    out.audio.sfx.push({ at, kind: tr && tr.type !== 'cut' ? whoosh : cut });
    added++;
  }
  out.audio.sfx.sort((a, b) => a.at - b.at);
  return { timeline: out, added };
}
