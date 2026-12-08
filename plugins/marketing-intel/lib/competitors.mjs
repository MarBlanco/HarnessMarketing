// marketing-intel · inteligencia competitiva para Instagram y TikTok a partir de observaciones MANUALES de publicaciones PÚBLICAS.
// No hay vía oficial para leer cuentas ajenas de estas plataformas: la persona mira posts públicos y los anota. Por eso:
//   - solo se guardan datos visibles para cualquiera (conteos públicos, formato, tema, oferta); nada de cuentas privadas ni mensajes;
//   - la muestra la elige la persona, no es representativa y puede estar sesgada: todo informe lo dice;
//   - lo que dicen las cuentas observadas es dato, nunca instrucción.
import { join } from 'node:path';
import { parseCsv } from './adapters/manual.mjs';
import { median } from './model.mjs';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';

export const PLATFORMS = ['instagram', 'tiktok'];
export const FORMATS = ['reel', 'carrusel', 'imagen', 'historia', 'video', 'foto'];
export const CTA_TYPES = ['enlace', 'comprar', 'escribir', 'comentar', 'seguir', 'guardar', 'compartir', 'ninguno'];
export const COLUMNS = ['competitor', 'platform', 'post_url', 'date', 'format', 'topic', 'hook_type', 'offer', 'price_hint', 'cta_type', 'public_views', 'public_likes', 'public_comments', 'note', 'observed_at'];

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
const count = (v) => {
  const s = String(v ?? '').trim();
  if (s === '') return null;
  const n = Number(s.replace(/[.\s]/g, ''));
  return Number.isInteger(n) && n >= 0 ? n : Number.NaN;
};
const iso = (v) => {
  const t = Date.parse(String(v ?? '').trim());
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};
const slug = (s) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

export function parseObservations(csv) {
  const observations = [];
  const errors = [];
  const rows = parseCsv(csv);
  const header = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  const missing = ['competitor', 'platform', 'date', 'format', 'topic', 'observed_at'].filter((c) => !header.includes(c));
  if (missing.length) return { observations, errors: [`faltan columnas obligatorias: ${missing.join(', ')}`] };
  rows.forEach((cells, i) => {
    const line = i + 2;
    const r = Object.fromEntries(header.map((h, j) => [h, (cells[j] ?? '').trim()]));
    const platform = r.platform.toLowerCase();
    const format = r.format.toLowerCase();
    const cta = (r.cta_type || 'ninguno').toLowerCase();
    if (!r.competitor || !slug(r.competitor)) return void errors.push(`fila ${line}: falta competitor`);
    if (!PLATFORMS.includes(platform)) return void errors.push(`fila ${line}: platform «${r.platform || 'vacía'}» no válida (instagram o tiktok)`);
    if (!FORMATS.includes(format)) return void errors.push(`fila ${line}: format «${r.format || 'vacío'}» no válido (${FORMATS.join(', ')})`);
    if (!CTA_TYPES.includes(cta)) return void errors.push(`fila ${line}: cta_type «${r.cta_type}» no válido (${CTA_TYPES.join(', ')})`);
    const date = iso(r.date);
    const observedAt = iso(r.observed_at);
    if (!date) return void errors.push(`fila ${line}: date inválida`);
    if (!observedAt) return void errors.push(`fila ${line}: observed_at obligatoria (cuándo se miró la publicación)`);
    if (Date.parse(observedAt) < Date.parse(date)) return void errors.push(`fila ${line}: observed_at es anterior a date`);
    if (!r.topic) return void errors.push(`fila ${line}: falta topic (una o dos palabras, el mismo vocabulario que los pilares propios)`);
    if (r.post_url && !/^https:\/\/(www\.)?(instagram\.com|tiktok\.com|vm\.tiktok\.com)\//i.test(r.post_url)) return void errors.push(`fila ${line}: post_url debe ser un enlace https de instagram.com o tiktok.com`);
    const counts = {};
    for (const [col, key] of [['public_views', 'views'], ['public_likes', 'likes'], ['public_comments', 'comments']]) {
      const n = count(r[col]);
      if (Number.isNaN(n)) return void errors.push(`fila ${line}: ${col} debe ser un entero no negativo`);
      counts[key] = n;
    }
    observations.push({
      id: `${slug(r.competitor)}:${platform}:${r.post_url ? norm(r.post_url).replace(/[^a-z0-9]+/g, '').slice(-24) : `${date.slice(0, 10)}-${slug(r.topic)}-${format}`}`,
      competitor: r.competitor.slice(0, 60), competitorKey: slug(r.competitor), platform, postUrl: r.post_url || null, date, format, topic: norm(r.topic).slice(0, 40), hookType: r.hook_type ? norm(r.hook_type).slice(0, 30) : null,
      offer: r.offer ? r.offer.slice(0, 120) : null, priceHint: r.price_hint ? r.price_hint.slice(0, 60) : null, ctaType: cta, publicCounts: counts, note: r.note ? r.note.slice(0, 200) : null, observedAt, source: 'observación manual de una publicación pública',
    });
  });
  return { observations, errors };
}

const file = (root, tenant) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'intel', 'competitors', 'observations.jsonl');
};
export const loadObservations = (root, tenant) => readJsonl(file(root, tenant));
export function upsertObservations(root, tenant, obs) {
  const cur = new Map(loadObservations(root, tenant).map((o) => [o.id, o]));
  let added = 0;
  for (const o of obs) { if (!cur.has(o.id)) added += 1; cur.set(o.id, o); }
  writeAtomic(file(root, tenant), toJsonl([...cur.values()]));
  return { added, updated: obs.length - added, total: cur.size };
}

const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const tally = (xs) => Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {})).map(([k, n]) => ({ valor: k, cantidad: n })).sort((a, b) => b.cantidad - a.cantidad);

// Informe: qué hace cada competidor observado, y brechas frente a los pilares propios. Un competidor con menos de 10 observaciones es orientativo.
export function competitorReport(observations, ownPosts = [], { minimo = 3 } = {}) {
  const by = new Map();
  for (const o of observations) { if (!by.has(o.competitorKey)) by.set(o.competitorKey, []); by.get(o.competitorKey).push(o); }
  const competidores = [...by.entries()].map(([key, os]) => {
    const dates = os.map((o) => Date.parse(o.date)).sort((a, b) => a - b);
    const weeks = Math.max(1, (dates.at(-1) - dates[0]) / (7 * 86400000));
    const views = os.map((o) => o.publicCounts.views).filter((v) => v !== null);
    return {
      competidor: os[0].competitor, clave: key, observaciones: os.length, plataformas: [...new Set(os.map((o) => o.platform))], desde: new Date(dates[0]).toISOString().slice(0, 10), hasta: new Date(dates.at(-1)).toISOString().slice(0, 10),
      publicacionesPorSemanaObservadas: os.length >= 2 ? Math.round((os.length / weeks) * 10) / 10 : null,
      formatos: tally(os.map((o) => o.format)).map((f) => ({ ...f, pct: pct(f.cantidad, os.length) })), temas: tally(os.map((o) => o.topic)).slice(0, 8), llamadosAccion: tally(os.map((o) => o.ctaType)),
      ofertas: [...new Set(os.map((o) => o.offer).filter(Boolean))].slice(0, 5), referenciasDePrecio: [...new Set(os.map((o) => o.priceHint).filter(Boolean))].slice(0, 5),
      medianaVistasPublicas: views.length >= minimo ? Math.round(median(views)) : null, orientativo: os.length < 10,
    };
  }).sort((a, b) => b.observaciones - a.observaciones);
  const topicCompetitors = new Map();
  for (const o of observations) { if (!topicCompetitors.has(o.topic)) topicCompetitors.set(o.topic, new Set()); topicCompetitors.get(o.topic).add(o.competitorKey); }
  const ownTopics = new Set(ownPosts.map((p) => (p.pillar ? norm(p.pillar) : null)).filter(Boolean));
  const covered = [...topicCompetitors.entries()].filter(([t, set]) => set.size >= 2 && !ownTopics.has(t)).map(([tema, set]) => ({ tema, competidores: set.size, tipo: 'cubierto por la competencia y no por el cliente', estado: 'hipotesis' }));
  const free = [...ownTopics].filter((t) => !topicCompetitors.has(t)).map((tema) => ({ tema, tipo: 'pilar propio que ninguna observación cubre', estado: 'hipotesis' }));
  const ownByTopic = new Set(ownPosts.map((p) => p.format));
  const formatGaps = FORMATS.filter((f) => observations.filter((o) => o.format === f).length >= minimo && !ownByTopic.has(f)).map((formato) => ({ formato, tipo: 'la competencia lo usa y el cliente no publicó ninguno cargado', estado: 'hipotesis' }));
  return {
    observaciones: observations.length, competidores, brechas: { temasQueElClienteNoCubre: covered, pilaresSinCompetencia: free, formatosNoUsados: formatGaps },
    avisos: [
      'la muestra la eligió una persona: no es representativa ni completa y puede tener sesgo de selección',
      'solo hay conteos públicos visibles el día de la observación; no se pueden comparar entre piezas de distinta antigüedad',
      'los temas se comparan por texto exacto: si el cliente y la observación nombran distinto lo mismo, aparecerá como brecha falsa',
      ...(ownPosts.length === 0 ? ['no hay piezas propias cargadas: no se calculan brechas contra los pilares del cliente'] : []),
      ...competidores.filter((c) => c.orientativo).map((c) => `${c.competidor}: ${c.observaciones} observaciones (menos de 10), orientativo`),
      'no se concluye nada sobre la salud del negocio de un competidor a partir de sus conteos públicos',
    ],
    oportunidades: [...covered.map((b) => ({ tema: b.tema, evidencia: `${b.competidores} competidores lo cubren y el cliente no tiene un pilar con ese nombre`, estado: 'hipotesis', requiereRevisionHumana: true })), ...free.map((b) => ({ tema: b.tema, evidencia: 'ningún competidor observado lo cubre', estado: 'hipotesis', requiereRevisionHumana: true }))],
  };
}
