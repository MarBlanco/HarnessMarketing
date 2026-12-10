// Guion contra material: cada clip de la línea de tiempo tiene que existir y su tramo (in/out) tiene que caber en el archivo.
// Lo mide con ffprobe; la comparación en sí es pura (se prueba sin archivos). No juzga si el plano «dice» lo que el guion pretende: eso lo mira una persona.
import { resolve } from 'node:path';
import { probe } from './catalog.mjs';

// infoOf(src) -> { duration, kind } | null si no existe o no se puede leer.
export function checkMaterial(t, infoOf) {
  const out = [];
  const used = new Map();
  t.clips.forEach((c, i) => {
    const w = `clips[${i}] (${c.id})`;
    const info = infoOf(c.src);
    if (!info) { out.push({ nivel: 'falla', texto: `${w}: no se encuentra o no se puede leer ${c.src}` }); return; }
    if (c.type === 'video') {
      if (info.kind !== 'video') out.push({ nivel: 'falla', texto: `${w}: ${c.src} no es un video` });
      else {
        if (c.out > info.duration + 0.05) out.push({ nivel: 'falla', texto: `${w}: out ${c.out} s pasa del final del crudo (${info.duration} s)` });
        if (c.in >= info.duration) out.push({ nivel: 'falla', texto: `${w}: in ${c.in} s está después del final del crudo (${info.duration} s)` });
      }
      const list = used.get(c.src) ?? [];
      list.push({ i, a: c.in, b: c.out });
      used.set(c.src, list);
    } else if (info.kind !== 'image') out.push({ nivel: 'falla', texto: `${w}: ${c.src} no es una imagen` });
  });
  for (const [src, list] of used) {
    for (let x = 0; x < list.length; x++) for (let y = x + 1; y < list.length; y++) {
      const o = Math.min(list[x].b, list[y].b) - Math.max(list[x].a, list[y].a);
      if (o > 0.2) out.push({ nivel: 'aviso', texto: `clips[${list[x].i}] y clips[${list[y].i}] repiten ${o.toFixed(1)} s del mismo tramo de ${src}` });
    }
  }
  const m = t.audio?.music;
  if (m && !infoOf(m.src)) out.push({ nivel: 'falla', texto: `audio.music: no se encuentra ${m.src}` });
  const vo = t.audio?.voiceover;
  if (vo && !infoOf(vo.src)) out.push({ nivel: 'falla', texto: `audio.voiceover: no se encuentra ${vo.src}` });
  return out;
}

export function infoFromDisk(baseDir) {
  return (src) => { try { const p = probe(resolve(baseDir, src)); return { duration: p.duration, kind: p.kind }; } catch { return null; } };
}
