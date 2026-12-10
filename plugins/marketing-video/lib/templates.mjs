// Plantillas de video a partir de fotos: promo de varias escenas, resumen de lo mejor y foto con movimiento.
// Arman un timeline.json válido; el estilo de la marca, la música (con su licencia) y los efectos se suman con los
// comandos que ya existen (timeline style, sfx-auto). No inventan material: una foto con movimiento sigue siendo una foto.
import { clipDuration, newTimeline, validateTimeline } from './timeline.mjs';
import { round } from './util.mjs';

export const TEMPLATE_KINDS = ['promo', 'reel', 'motion'];
export const TEMPLATE_INFO = {
  promo: { min: 2, max: 8, desc: 'promo de varias escenas: 2,6 s por foto, zoom alternado, transición suave y llamado a la acción al final' },
  reel: { min: 3, max: 12, desc: 'resumen de lo mejor: cortes rápidos de 1,3 s, un deslizamiento cada tres fotos' },
  motion: { min: 1, max: 1, desc: 'una sola foto con movimiento lento de zoom, 6 s' },
};

// Instante de inicio de cada clip dentro del video (las transiciones con solape se montan sobre el clip anterior).
function starts(clips) {
  let t = 0;
  return clips.map((c, i) => {
    const tr = c.transition;
    if (i > 0) t -= tr && tr.type !== 'cut' ? Math.min(tr.dur ?? 0.4, clipDuration(c), clipDuration(clips[i - 1])) : 0;
    const s = t;
    t += clipDuration(c);
    return round(Math.max(0, s));
  });
}

export function buildTemplate(kind, { images = [], project = 'plantilla', platform = 'reels', texts = [], cta } = {}) {
  const info = TEMPLATE_INFO[kind];
  if (!info) throw new Error(`plantilla desconocida «${kind}» (válidas: ${TEMPLATE_KINDS.join(', ')})`);
  const list = images.map((s) => String(s).trim()).filter(Boolean);
  if (list.length < info.min || list.length > info.max) throw new Error(`${kind}: necesita entre ${info.min} y ${info.max} imágenes (recibió ${list.length})`);
  if (list.some((s) => /['"\\\r\n]/.test(s))) throw new Error('las rutas de imagen no pueden llevar comillas, barras invertidas ni saltos de línea (usá / en la ruta)');
  const t = newTimeline({ project, platform });
  const dur = { promo: 2.6, reel: 1.3, motion: 6 }[kind];
  t.clips = list.map((src, i) => {
    const c = { id: `f${i + 1}`, type: 'image', src, duration: dur, fx: { zoom: kind === 'motion' ? 'in' : i % 2 ? 'out' : 'in' } };
    if (i > 0) c.transition = kind === 'promo' ? { type: 'smoothleft', dur: 0.4 } : kind === 'reel' && i % 3 === 0 ? { type: 'whipleft', dur: 0.25 } : { type: 'cut' };
    return c;
  });
  const at = starts(t.clips);
  const clean = (s) => String(s ?? '').trim();
  t.captions = [];
  t.clips.forEach((c, i) => {
    const text = clean(texts[i]);
    if (!text) return;
    const end = round(at[i] + clipDuration(c) - (i < t.clips.length - 1 && t.clips[i + 1].transition?.type !== 'cut' ? (t.clips[i + 1].transition?.dur ?? 0.4) : 0) - 0.1);
    t.captions.push({ start: round(at[i] + 0.3), end: Math.max(round(at[i] + 0.6), end), text, ...(i === 0 && kind !== 'motion' ? { style: 'title' } : {}) });
  });
  if (clean(cta) && kind !== 'reel') {
    const i = t.clips.length - 1;
    const total = round(at[i] + clipDuration(t.clips[i]));
    const start = round(Math.max(at[i] + 0.3, total - 2));
    for (const c of t.captions) if (c.end > start - 0.1) c.end = Math.max(round(c.start + 0.3), round(start - 0.1)); // el llamado a la acción no se pisa con el texto de la foto
    t.captions.push({ start, end: round(total - 0.05), text: clean(cta), style: 'cta' });
  }
  t.captions.sort((a, b) => a.start - b.start);
  const errs = validateTimeline(t);
  if (errs.length) throw new Error(`la plantilla armó un timeline inválido:\n- ${errs.join('\n- ')}`);
  return {
    timeline: t,
    notes: [
      'Son fotos: no se presentan como grabación. Si una foto muestra personas, hace falta su permiso de imagen.',
      'Música: sumá audio.music con su licencia (la responsabilidad es de quien publica), o dejalo en silencio.',
      'Estilo de la marca: `timeline style <timeline.json> --brand <id> --write`. Efectos: `timeline sfx-auto <timeline.json> --write`.',
      'Revisá el resultado con material-check, qc y publish-check antes de aprobar.',
    ],
  };
}
