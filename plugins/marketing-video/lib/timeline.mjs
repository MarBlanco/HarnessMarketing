// timeline.json: contrato neutro de edición. Cualquier app (o ffmpeg vía render.mjs) lo puede consumir.
// Tiempos en segundos. Los clips se encadenan en orden; la transición de un clip une con el anterior.
import { getProfile } from './profiles.mjs';
import { round } from './util.mjs';

// Las de xfade las trae ffmpeg; whipleft/whipright/whipup son deslizamientos rápidos con desenfoque de movimiento (propios).
export const XFADE = ['fade', 'dissolve', 'wipeleft', 'wiperight', 'wipeup', 'wipedown', 'slideleft', 'slideright', 'slideup', 'slidedown', 'circlecrop', 'rectcrop', 'distance', 'fadeblack', 'fadewhite', 'radial', 'smoothleft', 'smoothright', 'smoothup', 'smoothdown', 'circleopen', 'circleclose', 'vertopen', 'vertclose', 'horzopen', 'horzclose', 'pixelize', 'diagtl', 'diagtr', 'diagbl', 'diagbr', 'hlslice', 'hrslice', 'vuslice', 'vdslice', 'hblur', 'fadegrays', 'wipetl', 'wipetr', 'wipebl', 'wipebr', 'squeezeh', 'squeezev', 'zoomin', 'fadefast', 'fadeslow', 'hlwind', 'hrwind', 'vuwind', 'vdwind', 'coverleft', 'coverright', 'coverup', 'coverdown', 'revealleft', 'revealright', 'revealup', 'revealdown'];
export const WHIPS = { whipleft: 'slideleft', whipright: 'slideright', whipup: 'slideup' };
export const TRANSITIONS = ['cut', ...XFADE, ...Object.keys(WHIPS)];
export const GRADES = ['none', 'warm', 'cool', 'contrast', 'mono', 'cine', 'teal', 'studio'];
export const ZOOMS = ['none', 'in', 'out'];
export const FITS = ['fill', 'blur'];
export const SPEED_MIN = 0.25, SPEED_MAX = 4;
export const SFX_KINDS = ['whoosh', 'pop', 'riser', 'hit', 'click', 'boom', 'glitch', 'sparkle'];
export const CAPTION_STYLES = ['title', 'price', 'cta'];

export function newTimeline({ project, platform = 'reels' } = {}) {
  const p = getProfile(platform);
  return { version: 1, project: project ?? 'proyecto', platform, width: p.width, height: p.height, fps: p.fps, clips: [], captions: [], audio: { music: null, sfx: [], loudness: -14 } };
}

const num = (x) => typeof x === 'number' && Number.isFinite(x);

export function clipDuration(c) {
  if (c.type === 'image') return c.duration;
  const hold = c.hold ?? 0;
  const r = c.ramp;
  if (r && r.from > 0 && r.to > 0 && r.from !== r.to) return ((c.out - c.in) / (r.to - r.from)) * Math.log(r.to / r.from) + hold;
  return (c.out - c.in) / (c.speed ?? 1) + hold;
}

// Duración total real: las transiciones con solape restan su duración.
export function totalDuration(t) {
  let total = 0;
  t.clips.forEach((c, i) => {
    const d = clipDuration(c);
    const tr = c.transition;
    total += d - (i > 0 && tr && tr.type && tr.type !== 'cut' ? Math.min(tr.dur ?? 0.4, d, clipDuration(t.clips[i - 1])) : 0);
  });
  return round(total);
}

export function validateTimeline(t) {
  const errors = [];
  const e = (m) => errors.push(m);
  if (!t || typeof t !== 'object') return ['la línea de tiempo no es un objeto'];
  if (t.version !== 1) e('version debe ser 1');
  try { getProfile(t.platform); } catch (x) { e(x.message); }
  for (const k of ['width', 'height', 'fps']) if (!num(t[k]) || t[k] <= 0) e(`${k} debe ser un número positivo`);
  if (num(t.width) && t.width % 2) e('width debe ser par (H.264)');
  if (num(t.height) && t.height % 2) e('height debe ser par (H.264)');
  if (!Array.isArray(t.clips) || !t.clips.length) e('clips: debe haber al menos un clip');
  const ids = new Set();
  (t.clips ?? []).forEach((c, i) => {
    const w = `clips[${i}]`;
    if (!c.id || typeof c.id !== 'string') e(`${w}: falta id`);
    else if (ids.has(c.id)) e(`${w}: id repetido ${c.id}`);
    else ids.add(c.id);
    if (!c.src || typeof c.src !== 'string') e(`${w}: falta src`);
    if (!['video', 'image'].includes(c.type)) e(`${w}: type debe ser video o image`);
    if (c.type === 'image') { if (!num(c.duration) || c.duration <= 0) e(`${w}: la imagen necesita duration > 0`); }
    else {
      if (!num(c.in) || !num(c.out) || c.in < 0 || c.out <= c.in) e(`${w}: in/out inválidos (0 <= in < out)`);
      if (c.speed !== undefined && (!num(c.speed) || c.speed < SPEED_MIN || c.speed > SPEED_MAX)) e(`${w}: speed entre 0.25 y 4`);
      if (c.ramp !== undefined) {
        const r = c.ramp;
        if (!r || !num(r.from) || !num(r.to) || r.from < SPEED_MIN || r.from > SPEED_MAX || r.to < SPEED_MIN || r.to > SPEED_MAX || r.from === r.to) e(`${w}: ramp necesita from y to distintos, entre 0.25 y 4`);
        if (c.speed !== undefined) e(`${w}: usá speed o ramp, no los dos`);
      }
      if (c.hold !== undefined && (!num(c.hold) || c.hold < 0 || c.hold > 5)) e(`${w}: hold (congelar el último cuadro) entre 0 y 5 s`);
    }
    const fx = c.fx ?? {};
    if (fx.grade && !GRADES.includes(fx.grade)) e(`${w}: grade desconocido ${fx.grade}`);
    if (fx.zoom && !ZOOMS.includes(fx.zoom)) e(`${w}: zoom desconocido ${fx.zoom}`);
    if (fx.fit && !FITS.includes(fx.fit)) e(`${w}: fit desconocido ${fx.fit}`);
    if (fx.lut !== undefined && (typeof fx.lut !== 'string' || !/.cube$/i.test(fx.lut) || /['"]/.test(fx.lut))) e(`${w}: lut debe ser un archivo .cube sin comillas en la ruta`);
    if (fx.match !== undefined && (!fx.match || !num(fx.match.b) || !num(fx.match.s) || Math.abs(fx.match.b) > 0.3 || fx.match.s < 0.5 || fx.match.s > 1.6)) e(`${w}: match necesita b (-0.3..0.3) y s (0.5..1.6)`);
    if (fx.pulse !== undefined && fx.pulse !== true && fx.pulse !== false && (!num(fx.pulse) || fx.pulse < 0)) e(`${w}: pulse es true o el segundo del clip donde parpadea`);
    if (fx.match !== undefined && fx.match && ((fx.match.r !== undefined && (!num(fx.match.r) || Math.abs(fx.match.r) > 0.2)) || (fx.match.bl !== undefined && (!num(fx.match.bl) || Math.abs(fx.match.bl) > 0.2)))) e(`${w}: match.r y match.bl entre -0.2 y 0.2`);
    if (fx.focus !== undefined) {
      const f = fx.focus;
      if (c.type !== 'video') e(`${w}: focus solo para videos (grabaciones de pantalla)`);
      else if (!f || !num(f.x) || !num(f.y) || !num(f.w) || !num(f.h) || f.x < 0 || f.y < 0 || f.w < 0.1 || f.h < 0.1 || f.x + f.w > 1.0001 || f.y + f.h > 1.0001) e(`${w}: focus necesita x, y, w, h entre 0 y 1 (w y h al menos 0.1) y que la región entre en el cuadro`);
    }
    if (fx.clicks !== undefined) {
      if (c.type !== 'video') e(`${w}: clicks solo para videos`);
      else if (!Array.isArray(fx.clicks) || fx.clicks.length > 20 || fx.clicks.some((k) => !k || !num(k.at) || k.at < 0 || !num(k.x) || !num(k.y) || k.x < 0 || k.x > 1 || k.y < 0 || k.y > 1)) e(`${w}: clicks es una lista de hasta 20 con at (s) y x, y entre 0 y 1`);
    }
    if (fx.leak !== undefined && fx.leak !== true && (!num(fx.leak) || fx.leak <= 0 || fx.leak > 1)) e(`${w}: leak es true o una intensidad entre 0 y 1`);
    if (c.transition) {
      if (!TRANSITIONS.includes(c.transition.type)) e(`${w}: transición desconocida ${c.transition.type}`);
      if (c.transition.type !== 'cut' && c.transition.dur !== undefined && (!num(c.transition.dur) || c.transition.dur < 0.1 || c.transition.dur > 2)) e(`${w}: transition.dur entre 0.1 y 2`);
      if (i === 0 && c.transition.type !== 'cut') e(`${w}: el primer clip no puede llevar transición`);
    }
  });
  const total = errors.length ? 0 : totalDuration(t);
  (t.captions ?? []).forEach((c, i) => {
    if (!num(c.start) || !num(c.end) || c.end <= c.start) e(`captions[${i}]: start/end inválidos`);
    else if (total && c.start > total + 0.001) e(`captions[${i}]: empieza después del final del video`);
    if (typeof c.text !== 'string' || !c.text.trim()) e(`captions[${i}]: falta text`);
    if (c.style !== undefined && !CAPTION_STYLES.includes(c.style)) e(`captions[${i}]: style desconocido ${c.style} (válidos: ${CAPTION_STYLES.join(', ')})`);
  });
  const a = t.audio ?? {};
  if (a.music) {
    if (!a.music.src) e('audio.music.src faltante');
    if (a.music.volume !== undefined && (!num(a.music.volume) || a.music.volume < 0 || a.music.volume > 1)) e('audio.music.volume entre 0 y 1');
    if (!a.music.license || typeof a.music.license !== 'string') e('audio.music.license: anotá de dónde viene la música y su licencia (la responsabilidad es de quien publica)');
  }
  if (a.voiceover !== undefined) {
    const v = a.voiceover;
    if (!v || typeof v.src !== 'string' || !v.src) e('audio.voiceover.src faltante');
    if (v && v.at !== undefined && (!num(v.at) || v.at < 0)) e('audio.voiceover.at debe ser >= 0');
    if (v && v.volume !== undefined && (!num(v.volume) || v.volume < 0 || v.volume > 2)) e('audio.voiceover.volume entre 0 y 2');
    if (v && v.speech !== undefined && (!Array.isArray(v.speech) || v.speech.length > 40 || v.speech.some((r) => !Array.isArray(r) || r.length !== 2 || !num(r[0]) || !num(r[1]) || r[0] < 0 || r[1] <= r[0]))) e('audio.voiceover.speech es una lista de hasta 40 tramos [inicio, fin] en segundos');
    if (v && a.music && a.music.duck !== false && !v.speech) e('audio.voiceover con música: poné audio.music.duck en false, o agregá audio.voiceover.speech (tramos con voz, de `voice --ranges`) para que la música baje sola');
    if (v && v.synthetic !== undefined && typeof v.synthetic !== 'boolean') e('audio.voiceover.synthetic debe ser true o false');
  }
  (a.sfx ?? []).forEach((s, i) => {
    if (!SFX_KINDS.includes(s.kind)) e(`audio.sfx[${i}]: kind desconocido ${s.kind}`);
    if (!num(s.at) || s.at < 0) e(`audio.sfx[${i}]: at inválido`);
  });
  if (a.loudness !== undefined && (!num(a.loudness) || a.loudness > -5 || a.loudness < -30)) e('audio.loudness entre -30 y -5 LUFS');
  return errors;
}

// Mide ritmo y devuelve avisos (no bloquean). Los umbrales son criterios editoriales, no datos de plataforma.
export function timelineStats(t) {
  const durs = t.clips.map(clipDuration);
  const total = totalDuration(t);
  const warnings = [];
  const avg = durs.length ? total / durs.length : 0;
  if (durs[0] > 3) warnings.push(`el primer plano dura ${round(durs[0], 1)} s: el gancho debería quedar claro en los primeros 3 s`);
  if (avg > 6) warnings.push(`plano medio de ${round(avg, 1)} s: ritmo lento para video corto (probá cortar o mover la cámara con zoom)`);
  durs.forEach((d, i) => { if (d < 0.4) warnings.push(`clips[${i}] dura ${round(d, 2)} s: demasiado corto para leerse`); });
  const p = getProfile(t.platform);
  if (p.maxSeconds && total > p.maxSeconds) warnings.push(`dura ${total} s y el máximo conocido de ${t.platform} es ${p.maxSeconds} s (${p.verificado ? 'verificado' : 'no verificado'})`);
  if (!t.captions?.length) warnings.push('sin subtítulos: la mayoría mira sin sonido');
  if (!t.audio?.music && !t.audio?.sfx?.length) warnings.push('sin música ni efectos: considerá un colchón sonoro y efectos en los cortes');
  const kinds = new Set(t.clips.map((c) => c.src));
  return { total, clips: t.clips.length, cuts: Math.max(0, t.clips.length - 1), avgShot: round(avg, 2), cutsPerMinute: total ? round(((t.clips.length - 1) / total) * 60, 1) : 0, sources: kinds.size, captions: t.captions?.length ?? 0, warnings };
}
