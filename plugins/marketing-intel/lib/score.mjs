// marketing-intel · motor de viralidad v1. Es un análisis propio: nunca reemplaza ni se mezcla con un dato de la plataforma.
// Umbrales y pesos son hipótesis a calibrar con datos reales (docs/FASE-C-INTELIGENCIA.md).
import { median } from './model.mjs';

export const FORMULA_VERSION = 'v1';
export const WEIGHTS = { frente_al_canal: 50, velocidad: 20, interaccion: 20, frente_a_la_audiencia: 10 };
const DAY = 86400000;
const clamp = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
// Razón 1 vale 0 y razón 10 o más vale 100.
const ratioToScore = (r) => (r > 0 ? clamp(100 * Math.log10(r)) : 0);

const num = (m) => (m && m.kind !== 'no_disponible' && Number.isFinite(m.value) ? m.value : null);
const ageDays = (item, now) => Math.max(1, (now.getTime() - Date.parse(item.publishedAt)) / DAY);
const velocity = (item, now) => {
  const v = num(item.metrics?.views);
  return v === null ? null : v / ageDays(item, now);
};
const engagement = (item) => {
  const v = num(item.metrics?.views);
  const l = num(item.metrics?.likes);
  const c = num(item.metrics?.comments);
  return v && l !== null && c !== null ? (l + c) / v : null;
};

export function scoreVideo(item, { baseline = { type: 'ninguna', sampleSize: 0, medianViews: null }, cohort = [], now = new Date() } = {}) {
  const components = [];
  const missing = [];
  const views = num(item.metrics?.views);

  if (views !== null && baseline.type === 'canal' && baseline.medianViews > 0) {
    components.push({ name: 'frente_al_canal', value: ratioToScore(views / baseline.medianViews), weight: WEIGHTS.frente_al_canal, inputKinds: ['real'] });
  } else missing.push(views === null ? 'frente_al_canal:sin_vistas' : 'frente_al_canal:sin_linea_base_del_canal');

  const peers = cohort.filter((c) => c.id !== item.id);
  const vel = velocity(item, now);
  const peerVel = median(peers.map((c) => velocity(c, now)).filter((x) => x !== null));
  if (vel !== null && peers.length >= 3 && peerVel > 0) {
    components.push({ name: 'velocidad', value: ratioToScore(vel / peerVel), weight: WEIGHTS.velocidad, inputKinds: ['real'] });
  } else missing.push(vel === null ? 'velocidad:sin_vistas' : 'velocidad:cohorte_menor_a_3');

  const eng = engagement(item);
  const peerEng = median(peers.map(engagement).filter((x) => x !== null));
  if (eng !== null && peers.length >= 3 && peerEng > 0) {
    components.push({ name: 'interaccion', value: ratioToScore(eng / peerEng), weight: WEIGHTS.interaccion, inputKinds: ['real'] });
  } else missing.push(eng === null ? 'interaccion:faltan_me_gusta_o_comentarios' : 'interaccion:cohorte_menor_a_3');

  const subs = num(item.channel?.subscribers);
  if (views !== null && subs > 0) {
    components.push({ name: 'frente_a_la_audiencia', value: clamp(50 * (Math.log10(views / subs) + 1)), weight: WEIGHTS.frente_a_la_audiencia, inputKinds: ['estimado'] });
  } else missing.push('frente_a_la_audiencia:suscriptores_no_disponibles');

  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  let confidence = totalWeight / 100;
  if (components.some((c) => c.name === 'frente_al_canal') && baseline.sampleSize < 5) {
    confidence *= 0.8;
    missing.push('linea_base_menor_a_5_videos');
  }
  const score = totalWeight === 0 ? null : Math.round((components.reduce((s, c) => s + c.value * c.weight, 0) / totalWeight) * 10) / 10;
  confidence = Math.round(confidence * 100) / 100;
  let label = 'indeterminado';
  if (score !== null && confidence >= 0.3) label = score >= 70 && confidence >= 0.6 ? 'excepcional' : score >= 45 ? 'alto' : score >= 15 ? 'normal' : 'bajo';
  return {
    videoId: item.id, computedAt: now.toISOString(), formulaVersion: FORMULA_VERSION, score, confidence, label,
    components: components.map((c) => ({ ...c, value: Math.round(c.value * 10) / 10 })), missing,
    baseline: { type: baseline.type, sampleSize: baseline.sampleSize, medianViews: baseline.medianViews ?? null },
  };
}

// Ordena de mayor a menor puntuación; sin puntuación al final; a igual puntuación, mayor confianza primero.
export function rank(scores) {
  return [...scores].sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || b.confidence - a.confidence);
}
