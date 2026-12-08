// marketing-intel · rendimiento relativo de las piezas PROPIAS (fórmula own-v1).
// Compara cada pieza con la mediana de las otras piezas del mismo cliente, plataforma y formato. Es un análisis propio:
// no reemplaza ni corrige un dato de la plataforma. Pesos, escala y umbrales son hipótesis a calibrar con datos reales.
import { median } from './model.mjs';
import { rank } from './score.mjs';

export const FORMULA_VERSION = 'own-v1';
export const WEIGHTS = { alcance_relativo: 35, retencion: 20, interaccion_profunda: 25, audiencia_nueva: 10, conversion: 10 };
export const MATURITY_DAYS = 3;
const DAY = 86400000;
const clamp = (x, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, x));
// Una pieza típica (razón 1) vale 30. En volumen, 10 veces la mediana vale 100; en tasas, 3 veces.
const toScore = (ratio, k) => (ratio > 0 ? clamp(30 + (70 * Math.log(ratio)) / Math.log(k)) : 0);

const num = (m) => (m && m.kind !== 'no_disponible' && Number.isFinite(m.value) ? m.value : null);
const get = (p, k) => num(p.metrics?.[k]);
const volume = (p) => get(p, 'views') ?? get(p, 'reach');
const base = (p) => get(p, 'reach') ?? get(p, 'views');
const retention = (p) => {
  const c = get(p, 'completionPct');
  if (c !== null) return c;
  const w = get(p, 'avgWatchSec');
  const d = get(p, 'durationSec');
  return w !== null && d > 0 ? Math.min(100, (w / d) * 100) : null;
};
const depth = (p) => {
  const s = get(p, 'saves');
  const h = get(p, 'shares');
  const b = base(p);
  return s !== null && h !== null && b > 0 ? (s + h) / b : null;
};
const newAudience = (p) => get(p, 'nonFollowerPct');
const conversion = (p) => {
  const f = get(p, 'follows');
  const d = get(p, 'dms');
  const c = get(p, 'linkClicks');
  const b = base(p);
  return f !== null && d !== null && c !== null && b > 0 ? (f + d + c) / b : null;
};

const COMPONENTS = [
  ['alcance_relativo', volume, 10, 'faltan_vistas_y_alcance'],
  ['retencion', retention, 3, 'faltan_retencion_o_duracion'],
  ['interaccion_profunda', depth, 3, 'faltan_guardados_o_compartidos'],
  ['audiencia_nueva', newAudience, 3, 'falta_porcentaje_de_no_seguidores'],
  ['conversion', conversion, 3, 'faltan_seguidores_nuevos_mensajes_o_clics'],
];

export function scoreOwnPost(post, history = []) {
  const peers = history.filter((p) => p.id !== post.id && p.platform === post.platform && p.format === post.format);
  const components = [];
  const missing = [];
  for (const [name, read, k, why] of COMPONENTS) {
    const mine = read(post);
    if (mine === null) {
      missing.push(`${name}:${why}`);
      continue;
    }
    const ref = median(peers.map(read).filter((x) => x !== null));
    const usable = peers.map(read).filter((x) => x !== null).length;
    if (usable < 3 || !(ref > 0)) {
      missing.push(`${name}:comparables_menor_a_3`);
      continue;
    }
    components.push({ name, value: toScore(mine / ref, k), weight: WEIGHTS[name], ratio: Math.round((mine / ref) * 100) / 100 });
  }
  const totalWeight = components.reduce((s, c) => s + c.weight, 0);
  let confidence = totalWeight / 100;
  if (components.length && peers.length < 5) {
    confidence *= 0.8;
    missing.push('menos_de_5_piezas_comparables');
  }
  const age = (Date.parse(post.observedAt) - Date.parse(post.publishedAt)) / DAY;
  if (age < MATURITY_DAYS) {
    confidence *= 0.6;
    missing.push(`pieza_inmadura_menor_a_${MATURITY_DAYS}_dias`);
  }
  const score = totalWeight === 0 ? null : Math.round((components.reduce((s, c) => s + c.value * c.weight, 0) / totalWeight) * 10) / 10;
  confidence = Math.round(confidence * 100) / 100;
  let label = 'indeterminado';
  if (score !== null && confidence >= 0.3) label = score >= 70 && confidence >= 0.6 ? 'excepcional' : score >= 45 ? 'alto' : score >= 15 ? 'normal' : 'bajo';
  return {
    postId: post.id, formulaVersion: FORMULA_VERSION, score, confidence, label,
    components: components.map((c) => ({ ...c, value: Math.round(c.value * 10) / 10 })), missing,
    baseline: { peers: peers.length, medianVolume: median(peers.map(volume).filter((x) => x !== null)) },
  };
}

export function scoreAll(posts) {
  return posts.map((p) => scoreOwnPost(p, posts));
}
export const rankOwn = (scores) => rank(scores);

// Qué patrones se repiten: mediana de la puntuación por formato, pilar y tipo de gancho. Con menos de 3 piezas no se concluye.
export function summarizeByGroup(posts, scores) {
  const byId = new Map(scores.map((s) => [s.postId, s]));
  const out = {};
  for (const [field, label] of [['format', 'formato'], ['pillar', 'pilar'], ['hookType', 'tipo_de_gancho']]) {
    const groups = new Map();
    for (const p of posts) {
      const key = p[field];
      const s = byId.get(p.id);
      if (!key || !s || s.score === null || s.confidence < 0.3) continue;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(s.score);
    }
    out[label] = [...groups.entries()]
      .map(([grupo, xs]) => ({ grupo, piezas: xs.length, medianaPuntuacion: Math.round(median(xs) * 10) / 10, alcanza: xs.length >= 3 }))
      .sort((a, b) => b.medianaPuntuacion - a.medianaPuntuacion);
  }
  return out;
}

// Compara dos períodos por fecha de publicación: mediana de puntuación y de vistas. Con menos de 3 piezas puntuadas en un período no se compara.
export function comparePeriods(posts, scores, a, b) {
  const byId = new Map(scores.map((s) => [s.postId, s]));
  const within = (p, r) => {
    const t = Date.parse(p.publishedAt);
    return t >= Date.parse(r.from) && t <= Date.parse(`${r.to}T23:59:59.999Z`);
  };
  const stats = (r) => {
    const ps = posts.filter((p) => within(p, r));
    const sc = ps.map((p) => byId.get(p.id)).filter((s) => s && s.score !== null && s.confidence >= 0.3);
    const views = ps.map((p) => p.metrics?.views?.value).filter((v) => typeof v === 'number');
    return { desde: r.from, hasta: r.to, piezas: ps.length, puntuadas: sc.length, medianaPuntuacion: sc.length ? Math.round(median(sc.map((s) => s.score)) * 10) / 10 : null, medianaVistas: views.length ? Math.round(median(views)) : null };
  };
  const A = stats(a);
  const B = stats(b);
  const ok = A.puntuadas >= 3 && B.puntuadas >= 3;
  return {
    periodoA: A, periodoB: B,
    diferenciaPuntuacion: ok ? Math.round((B.medianaPuntuacion - A.medianaPuntuacion) * 10) / 10 : null,
    conclusion: ok ? 'orientativa: es una correlación, no una causa' : 'no alcanza: hacen falta al menos 3 piezas puntuadas en cada período',
  };
}
