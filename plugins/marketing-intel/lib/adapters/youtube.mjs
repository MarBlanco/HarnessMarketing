// marketing-intel · adaptador de YouTube Data API v3 (datos públicos). Cuota y campos: docs/INTEL-PROVEEDORES.md.
// La forma de las respuestas sigue los campos leídos en la documentación oficial (2026-12-06); verificarla contra una
// respuesta real al conectar la clave. La clave nunca se imprime, se guarda ni se incluye en un mensaje de error.
import { addDays, isoDurationToSec, median, noDisponible, real, toCount } from '../model.mjs';

export const RETENTION_DAYS = 30; // resumen de la política de YouTube: confirmar en la página completa
export const SEARCH_DAILY_LIMIT = 100; // cuota por defecto de search.list leída en la documentación
const BASE = 'https://www.googleapis.com/youtube/v3';

const url = (path, params) => {
  const u = new URL(`${BASE}/${path}`);
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') u.searchParams.set(name, String(value));
  }
  return u.toString();
};

export const buildSearchUrl = (p) => url('search', { part: 'snippet', type: 'video', q: p.q, channelId: p.channelId, regionCode: p.regionCode, relevanceLanguage: p.relevanceLanguage, publishedAfter: p.publishedAfter, publishedBefore: p.publishedBefore, order: p.order ?? 'viewCount', videoDuration: p.videoDuration, maxResults: p.maxResults ?? 25, pageToken: p.pageToken, key: p.apiKey });
export const buildVideosUrl = (ids, apiKey) => url('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(','), key: apiKey });
export const buildChannelsUrl = (ids, apiKey) => url('channels', { part: 'snippet,statistics,contentDetails', id: ids.join(','), key: apiKey });
export const buildUploadsUrl = (playlistId, apiKey, maxResults = 20) => url('playlistItems', { part: 'contentDetails', playlistId, maxResults, key: apiKey });

export function parseSearchResponse(json) {
  return (json?.items ?? [])
    .filter((i) => i?.id?.videoId)
    .map((i) => ({ videoId: i.id.videoId, channelId: i.snippet?.channelId ?? null, title: i.snippet?.title ?? null, publishedAt: i.snippet?.publishedAt ?? null }));
}

// Une un video con su canal y devuelve un video-item. Cada métrica lleva su rótulo.
export function normalizeVideo(video, channel, { now = new Date(), adapterId = 'youtube' } = {}) {
  const st = video.statistics ?? {};
  const metric = (v, label) => (toCount(v) === null ? noDisponible(`${label} no devuelto por la API`) : real(toCount(v)));
  const dur = isoDurationToSec(video.contentDetails?.duration);
  const cs = channel?.statistics;
  let subs;
  if (!cs) subs = noDisponible('canal no consultado');
  else if (cs.hiddenSubscriberCount) subs = noDisponible('el canal oculta sus suscriptores');
  else if (toCount(cs.subscriberCount) === null) subs = noDisponible();
  else subs = real(toCount(cs.subscriberCount), 'redondeado a tres cifras significativas por YouTube');
  const item = {
    id: `youtube:${video.id}`,
    platform: 'youtube',
    platformVideoId: video.id,
    url: `https://www.youtube.com/watch?v=${video.id}`,
    title: video.snippet?.title,
    description: video.snippet?.description,
    channel: { id: video.snippet?.channelId, name: video.snippet?.channelTitle, subscribers: subs },
    publishedAt: video.snippet?.publishedAt,
    durationSec: dur === null ? noDisponible('duración no interpretable') : real(dur),
    ...(dur !== null ? { format: dur <= 60 ? 'corto' : 'largo' } : {}),
    metrics: { views: metric(st.viewCount, 'viewCount'), likes: metric(st.likeCount, 'likeCount'), comments: metric(st.commentCount, 'commentCount') },
    source: { adapter: adapterId, provider: 'YouTube Data API v3', method: 'api', extractedAt: now.toISOString() },
    retention: { expiresAt: addDays(now, RETENTION_DAYS).toISOString(), policy: `youtube-${RETENTION_DAYS}d` },
    flags: dur !== null ? ['formato_inferido_por_duracion'] : [],
  };
  if (video.snippet?.defaultAudioLanguage) item.language = video.snippet.defaultAudioLanguage;
  return item;
}

const redact = (text, secret) => (secret ? String(text).split(secret).join('[CLAVE]') : String(text));

export function createYouTubeAdapter({ apiKey, fetchImpl = globalThis.fetch, now = () => new Date(), searchLimit = SEARCH_DAILY_LIMIT } = {}) {
  if (!apiKey) throw new Error('falta apiKey: la carga el operador desde una variable de entorno, nunca desde un archivo versionado');
  const used = { search: 0, units: 0 };

  async function call(builtUrl, cost = 1) {
    let res;
    try {
      res = await fetchImpl(builtUrl);
    } catch (err) {
      throw new Error(`YouTube: falló la conexión (${redact(err.message, apiKey)})`);
    }
    used.units += cost;
    if (!res.ok) {
      let detail = '';
      try {
        detail = (await res.json())?.error?.message ?? '';
      } catch {
        // sin detalle en el cuerpo
      }
      throw new Error(`YouTube respondió ${res.status}${detail ? `: ${redact(detail, apiKey)}` : ''}`);
    }
    return res.json();
  }

  return {
    id: 'youtube',
    platforms: ['youtube'],
    retentionDays: RETENTION_DAYS,
    capabilities: { search: true, getByIds: true, channelBaseline: true, comments: false, transcript: false },
    quota: () => ({ searchCallsUsed: used.search, searchCallsLimit: searchLimit, searchCallsLeft: Math.max(0, searchLimit - used.search), unitsUsed: used.units, note: 'cuota por defecto leída el 2026-12-06; el límite real del proyecto puede ser distinto' }),
    async search(query) {
      if (used.search >= searchLimit) throw new Error(`se alcanzó el tope de ${searchLimit} búsquedas; se detiene sin reintentar`);
      used.search += 1;
      return parseSearchResponse(await call(buildSearchUrl({ ...query, apiKey })));
    },
    async getByIds(ids) {
      const out = [];
      for (let i = 0; i < ids.length; i += 50) {
        const vids = (await call(buildVideosUrl(ids.slice(i, i + 50), apiKey)))?.items ?? [];
        const channelIds = [...new Set(vids.map((v) => v.snippet?.channelId).filter(Boolean))];
        const chans = channelIds.length ? (await call(buildChannelsUrl(channelIds, apiKey)))?.items ?? [] : [];
        const byId = new Map(chans.map((c) => [c.id, c]));
        for (const v of vids) out.push(normalizeVideo(v, byId.get(v.snippet?.channelId), { now: now(), adapterId: 'youtube' }));
      }
      return out;
    },
    // Mediana de vistas de los últimos videos subidos del canal: la línea base del motor de viralidad.
    async channelBaseline(channelId, { sample = 20 } = {}) {
      const ch = (await call(buildChannelsUrl([channelId], apiKey)))?.items?.[0];
      const uploads = ch?.contentDetails?.relatedPlaylists?.uploads;
      if (!uploads) return { type: 'ninguna', sampleSize: 0, medianViews: null };
      const ids = ((await call(buildUploadsUrl(uploads, apiKey, sample)))?.items ?? []).map((i) => i.contentDetails?.videoId).filter(Boolean);
      const vids = ids.length ? (await call(buildVideosUrl(ids, apiKey)))?.items ?? [] : [];
      const views = vids.map((v) => toCount(v.statistics?.viewCount)).filter((v) => v !== null);
      return { type: views.length ? 'canal' : 'ninguna', sampleSize: views.length, medianViews: median(views) };
    },
  };
}
