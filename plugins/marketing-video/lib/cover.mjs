// Portada: toma el mejor fotograma del video terminado (por nitidez y exposición) y le escribe el texto de la marca.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { run, round } from './util.mjs';
import { probe } from './catalog.mjs';
import { toAss } from './captions.mjs';
import { bestSegments } from './best.mjs';

export function makeCover(videoPath, outPng, { text, at, width, height, font = 'Arial' } = {}) {
  const info = probe(videoPath);
  const path = info.path;
  const when = at ?? (() => { const w = bestSegments(path, { len: 1, n: 1 }).top[0]; return round((w.start + w.end) / 2, 2); })();
  const W = width ?? info.width ?? 1080, H = height ?? info.height ?? 1920;
  const dir = mkdtempSync(join(tmpdir(), 'mv-cover-'));
  try {
    let vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`; // recorta al formato pedido sin deformar
    if (text) {
      writeFileSync(join(dir, 'c.ass'), toAss([{ start: 0, end: 5, text, style: 'title' }], { width: W, height: H, font, animate: false }));
      vf += ',ass=c.ass'; // ruta relativa y cwd en la carpeta temporal: evita escapar la unidad de Windows
    }
    const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file', '-ss', String(when), '-i', path, '-frames:v', '1', '-vf', vf, resolve(outPng)], { cwd: dir });
    if (r.status !== 0) throw new Error(`ffmpeg no pudo armar la portada: ${r.stderr.trim().split('\n').pop()}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  return { at: when, out: resolve(outPng) };
}
