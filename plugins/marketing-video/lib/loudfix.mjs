// Corrección de volumen del video terminado. El loudnorm de una sola pasada se queda corto cuando el audio es poco (por ejemplo solo
// efectos y ambiente): el limitador de picos recorta y el volumen integrado queda bajo el objetivo. Acá se mide el resultado real y,
// si se pasa de la tolerancia, se sube la ganancia y se limita el pico, regrabando solo el audio (el video se copia sin tocar).
import { renameSync, rmSync } from 'node:fs';
import { run, round } from './util.mjs';
import { parseLoudnorm } from './qc.mjs';

export function measureLoudness(path, target = -14) {
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-protocol_whitelist', 'file', '-i', path, '-vn', '-af', `loudnorm=I=${target}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-']);
  return parseLoudnorm(r.stderr);
}

// Ganancia en dB que lleva el volumen medido al objetivo, acotada para no amplificar ruido de más.
export function gainFor(integrated, target = -14, maxGain = 9) {
  return round(Math.max(-12, Math.min(maxGain, target - integrated)), 2);
}

export function fixLoudness(path, { target = -14, tolerance = 1.5, tries = 3 } = {}) {
  let m = measureLoudness(path, target);
  const log = [];
  for (let i = 0; i < tries && m && Math.abs(m.integrated - target) > tolerance; i++) {
    const gain = gainFor(m.integrated, target);
    const tmp = `${path}.fix.mp4`;
    const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file', '-i', path, '-map', '0:v', '-map', '0:a', '-c:v', 'copy',
      '-af', `volume=${gain}dB,alimiter=limit=0.75:level=disabled`, '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', tmp]);
    if (r.status !== 0) { rmSync(tmp, { force: true }); throw new Error(`ffmpeg no pudo corregir el volumen: ${r.stderr.trim().split('\n').pop()}`); }
    renameSync(tmp, path);
    const next = measureLoudness(path, target);
    log.push({ antes: m.integrated, ganancia: gain, despues: next?.integrated ?? null, picoReal: next?.truePeak ?? null });
    m = next;
  }
  return { final: m, pasos: log };
}
