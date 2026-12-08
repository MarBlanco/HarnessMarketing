// Variante de gancho para prueba A/B: mismo video, otro arranque (texto de apertura y, si se pide, otro tramo en el primer clip).
// La duración del primer clip no cambia, así que subtítulos, sonidos y transiciones siguen alineados.
import { clipDuration } from './timeline.mjs';
import { round } from './util.mjs';

export function hookVariant(t, { text, src, in: tin } = {}) {
  if (!text && !src) throw new Error('indicá el texto nuevo (--text) y/o otro tramo (--src y --in)');
  const out = structuredClone(t);
  const c0 = out.clips[0];
  if (text) {
    const cap = out.captions?.find((c) => c.start < clipDuration(c0));
    if (!cap) throw new Error('el primer clip no tiene subtítulo de apertura para reemplazar');
    cap.text = text;
    delete cap.words;
  }
  if (src) {
    if (c0.type !== 'video') throw new Error('el primer clip debe ser un video para cambiar su tramo');
    const d = clipDuration(c0);
    const from = Number(tin ?? 0);
    if (!Number.isFinite(from) || from < 0) throw new Error('--in inválido');
    c0.src = src;
    c0.in = round(from, 2);
    c0.out = round(from + d * (c0.speed ?? 1), 2);
    delete c0.ramp;
  }
  return out;
}
