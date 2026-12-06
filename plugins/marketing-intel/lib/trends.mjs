// marketing-intel · Trend Radar. Una señal es «preliminar» hasta cumplir los umbrales; entonces es «verificada».
// Umbrales (hipótesis a calibrar): al menos 5 videos de al menos 3 canales en la última extracción, y más videos
// que en la extracción anterior (crecimiento observado), con al menos 2 extracciones.
export const THRESHOLDS = { minVideos: 5, minChannels: 3, minBatches: 2 };

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
const matches = (item, term) => (item.hashtags ?? []).some((h) => norm(h) === term) || norm(item.title).includes(term);

// batches: [{ extractedAt, items: video-item[] }] ordenadas de la más vieja a la más nueva.
export function detectTrend({ term, platform, niche, region, windowDays = 14, batches }) {
  const t = norm(term).replace(/^#/, '');
  const stats = batches.map((b) => {
    const hits = b.items.filter((i) => i.platform === platform && matches(i, t) && Date.parse(b.extractedAt) - Date.parse(i.publishedAt) <= windowDays * 86400000);
    return { extractedAt: b.extractedAt, hits, channels: new Set(hits.map((h) => h.channel?.id ?? h.channel?.name).filter(Boolean)) };
  });
  const last = stats.at(-1);
  const prev = stats.at(-2);
  const reasons = [];
  if (stats.length < THRESHOLDS.minBatches) reasons.push(`hay ${stats.length} extracción(es); se necesitan ${THRESHOLDS.minBatches}`);
  if ((last?.hits.length ?? 0) < THRESHOLDS.minVideos) reasons.push(`${last?.hits.length ?? 0} videos; se necesitan ${THRESHOLDS.minVideos}`);
  if ((last?.channels.size ?? 0) < THRESHOLDS.minChannels) reasons.push(`${last?.channels.size ?? 0} canales distintos; se necesitan ${THRESHOLDS.minChannels}`);
  if (prev && last.hits.length <= prev.hits.length) reasons.push('sin crecimiento respecto de la extracción anterior');
  const verified = reasons.length === 0;
  return {
    id: `${platform}:${region}:${t}`, platform, niche, region, term: t, windowDays,
    evidence: (last?.hits ?? []).map((h) => ({ videoId: h.id, channelId: String(h.channel?.id ?? h.channel?.name ?? 'desconocido'), extractedAt: last.extractedAt, views: h.metrics.views.value })),
    status: verified ? 'verificada' : 'preliminar',
    reason: verified ? `cumple los umbrales: ${last.hits.length} videos, ${last.channels.size} canales, crecimiento frente a la extracción anterior` : `preliminar: ${reasons.join('; ')}`,
  };
}

// Reconstruye las extracciones por día a partir del historial del catálogo (items.jsonl + snapshots.jsonl).
export function batchesFromCatalog(items, snapshots) {
  const byId = new Map(items.map((i) => [i.id, i]));
  const days = new Map();
  for (const s of snapshots) {
    const day = String(s.extractedAt).slice(0, 10);
    if (!days.has(day)) days.set(day, new Set());
    days.get(day).add(s.id);
  }
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, ids]) => ({ extractedAt: `${day}T23:59:59.000Z`, items: [...ids].map((id) => byId.get(id)).filter(Boolean) }));
}
