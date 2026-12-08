// Hoja de contacto: un fotograma por corte (y por transición, a mitad) para revisar todo el video de una mirada.
import { rmSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run, round } from './util.mjs';
import { probe } from './catalog.mjs';
import { clipStarts } from './beats.mjs';
import { totalDuration } from './timeline.mjs';

// Tiempos a mirar: inicio, a mitad de cada transición (o justo después de un corte seco) y cierre.
export function reviewPoints(t) {
  const starts = clipStarts(t);
  const total = totalDuration(t);
  const pts = [{ at: 0.1, label: 'inicio' }];
  for (let k = 1; k < t.clips.length; k++) {
    const tr = t.clips[k].transition;
    const solape = tr && tr.type !== 'cut' ? Math.min(tr.dur ?? 0.4, starts[k].d) : 0;
    pts.push({ at: round(starts[k].s0 + (solape ? solape / 2 : 0.08)), label: `${k}: ${solape ? tr.type : 'corte'}` });
  }
  pts.push({ at: round(Math.max(0, total - 0.15)), label: 'final' });
  return pts;
}

export function contactSheet(videoPath, t, outPng, { cols = 6, width = 270 } = {}) {
  const path = probe(videoPath).path;
  const pts = reviewPoints(t);
  const dir = mkdtempSync(join(tmpdir(), 'mv-sheet-'));
  try {
    pts.forEach((p, i) => {
      const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file', '-ss', String(p.at), '-i', path, '-frames:v', '1', '-vf', `scale=${width}:-2`, join(dir, `f${String(i).padStart(3, '0')}.png`)]);
      if (r.status !== 0) throw new Error(`no se pudo extraer el fotograma en ${p.at} s`);
    });
    const rows = Math.ceil(pts.length / cols);
    const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-framerate', '1', '-i', join(dir, 'f%03d.png'), '-vf', `tile=${Math.min(cols, pts.length)}x${rows}:padding=4:color=black`, '-frames:v', '1', outPng]);
    if (r.status !== 0) throw new Error('no se pudo armar la hoja de contacto');
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return pts;
}
