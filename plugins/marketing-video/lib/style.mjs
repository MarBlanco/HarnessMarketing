// Estilo de video por cliente: el bloque opcional `video` de brand.json fija los valores por defecto de la edición
// (subtítulos, gradación, transición, zoom de fotos, música). Solo rellena lo que la línea de tiempo no define:
// lo que ya está escrito en timeline.json manda siempre.
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { assColor } from './cover.mjs';
import { GRADES, TRANSITIONS, ZOOMS } from './timeline.mjs';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const KEYS = ['captions', 'grade', 'transition', 'zoom', 'music'];

export function validateVideoStyle(v) {
  const errors = [];
  const e = (m) => errors.push(`video.${m}`);
  if (v === undefined) return errors;
  if (!v || typeof v !== 'object' || Array.isArray(v)) return ['video debe ser un objeto'];
  for (const k of Object.keys(v)) if (!KEYS.includes(k)) e(`${k}: campo desconocido (válidos: ${KEYS.join(', ')})`);
  const c = v.captions;
  if (c !== undefined) {
    if (!c || typeof c !== 'object') e('captions debe ser un objeto');
    else {
      for (const k of ['primaryColor', 'highlightColor']) if (c[k] !== undefined && !HEX.test(c[k])) e(`captions.${k} debe ser #RRGGBB`);
      if (c.font !== undefined && (typeof c.font !== 'string' || !c.font.trim() || /[,'"\\\r\n]/.test(c.font))) e('captions.font: nombre de tipografía sin comas, comillas ni barras');
      if (c.size !== undefined && (typeof c.size !== 'number' || c.size < 20 || c.size > 200)) e('captions.size entre 20 y 200');
    }
  }
  if (v.grade !== undefined && !GRADES.includes(v.grade)) e(`grade desconocido ${v.grade}`);
  if (v.zoom !== undefined && !ZOOMS.includes(v.zoom)) e(`zoom desconocido ${v.zoom}`);
  if (v.transition !== undefined) {
    const t = v.transition;
    if (!t || !TRANSITIONS.includes(t.type)) e(`transition.type desconocido ${t?.type}`);
    else if (t.dur !== undefined && (typeof t.dur !== 'number' || t.dur < 0.1 || t.dur > 2)) e('transition.dur entre 0.1 y 2');
  }
  if (v.music !== undefined) {
    const m = v.music;
    if (!m || typeof m !== 'object') e('music debe ser un objeto');
    else {
      if (m.volume !== undefined && (typeof m.volume !== 'number' || m.volume < 0 || m.volume > 1)) e('music.volume entre 0 y 1');
      if (m.duck !== undefined && typeof m.duck !== 'boolean') e('music.duck debe ser true o false');
    }
  }
  return errors;
}

// Carga el bloque `video` de una marca: ruta a un brand.json, o id de cliente (tenants/<id>/brand.json o tenants/examples/<id>.json).
export function loadVideoStyle(ref, root = '.') {
  const cands = /[\\/]|\.json$/i.test(ref) ? [resolve(ref)] : [join(root, 'tenants', ref, 'brand.json'), join(root, 'tenants', 'examples', `${ref}.json`)];
  const file = cands.find((f) => existsSync(f));
  if (!file) throw new Error(`no encuentro la marca «${ref}» (probé: ${cands.join(', ')})`);
  const brand = JSON.parse(readFileSync(file, 'utf8'));
  return { file, video: brand.video };
}

// Opciones de toAss a partir de timeline.style.captions; --font de la línea de comandos pisa la tipografía.
export function captionOpts(t, fontOverride) {
  const c = t?.style?.captions ?? {};
  const o = {};
  const font = fontOverride ?? c.font;
  if (font && typeof font === 'string' && !/[,'"\\\r\n]/.test(font)) o.font = font;
  if (typeof c.size === 'number' && c.size >= 20 && c.size <= 200) o.size = c.size;
  const hi = assColor(c.highlightColor);
  const base = assColor(c.primaryColor);
  if (hi) o.primary = hi;
  if (base) o.secondary = base;
  return o;
}

// Devuelve una copia de la línea de tiempo con el estilo aplicado y la lista de cambios. No pisa lo ya definido.
export function applyStyle(t, v) {
  const errs = validateVideoStyle(v);
  if (errs.length) throw new Error(`estilo inválido:\n- ${errs.join('\n- ')}`);
  const out = JSON.parse(JSON.stringify(t));
  const changes = [];
  if (!v) return { timeline: out, changes };
  if (v.captions) {
    out.style = { ...(out.style ?? {}), captions: { ...v.captions, ...(out.style?.captions ?? {}) } };
    changes.push('subtítulos: estilo de la marca (lo que ya estaba en timeline.style.captions se respeta)');
  }
  out.clips.forEach((c, i) => {
    c.fx = c.fx ?? {};
    if (v.grade && c.fx.grade === undefined) { c.fx.grade = v.grade; changes.push(`clips[${i}]: grade ${v.grade}`); }
    if (v.zoom && c.type === 'image' && c.fx.zoom === undefined) { c.fx.zoom = v.zoom; changes.push(`clips[${i}]: zoom ${v.zoom}`); }
    if (v.transition && i > 0 && c.transition === undefined) { c.transition = { type: v.transition.type, ...(v.transition.dur ? { dur: v.transition.dur } : {}) }; changes.push(`clips[${i}]: transición ${v.transition.type}`); }
    if (!Object.keys(c.fx).length) delete c.fx;
  });
  if (v.music && out.audio?.music) {
    const m = out.audio.music;
    if (v.music.volume !== undefined && m.volume === undefined) { m.volume = v.music.volume; changes.push(`música: volumen ${v.music.volume}`); }
    if (v.music.duck !== undefined && m.duck === undefined) { m.duck = v.music.duck; changes.push(`música: duck ${v.music.duck}`); }
  }
  return { timeline: out, changes };
}
