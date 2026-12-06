// marketing-intel · importadores de archivos con respuestas de las APIs oficiales, para las cuentas PROPIAS. No hacen llamadas de red ni piden credenciales:
// la persona guarda la respuesta de la API (con su propio acceso) y la carga aquí.
//
// Lo VERIFICADO en documentación oficial (leída el 2026-12-06, ver docs/MEDICION-PROPIA.md):
//   Instagram (developers.facebook.com/docs/instagram-platform/reference/instagram-media/insights): métricas views, reach, likes, comments, shares, saved,
//     follows, profile_visits, ig_reels_avg_watch_time (nombres). Sin insights para los elementos hijos de un álbum.
//   TikTok Display API (developers.tiktok.com/docs/en/tiktok-api-v2-video-object): campos id, create_time (segundos Unix UTC), duration (segundos),
//     view_count, like_count, comment_count, share_count, share_url.
// Lo NO verificado y que por eso se pide explícito o se deja «no disponible»: la unidad de ig_reels_avg_watch_time, la forma exacta del sobre de la
// respuesta, los valores de media_product_type y cualquier exportación CSV de los paneles. Una métrica que la API no da queda «no disponible»; nada se estima.
import { rowToPost } from './own.mjs';

const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' && v !== undefined ? String(Math.round(Number(v))) : '');
const iso = (v) => {
  const t = typeof v === 'number' ? v * 1000 : Date.parse(String(v ?? ''));
  return Number.isNaN(t) || t === undefined ? '' : new Date(t).toISOString();
};
const asList = (json) => (Array.isArray(json) ? json : json?.data?.videos ?? json?.videos ?? json?.data ?? []);

// Una respuesta de insights de Graph API es una lista de {name, values:[{value}]} o {name, total_value:{value}}.
export function insightValue(insights, name) {
  const list = Array.isArray(insights) ? insights : insights?.data ?? [];
  const m = list.find((x) => x?.name === name);
  if (!m) return null;
  const v = m.total_value?.value ?? m.values?.[0]?.value;
  return typeof v === 'number' && v >= 0 ? v : null;
}

const IG_FORMATS = { reel: 'reel', carrusel: 'carrusel', imagen: 'imagen', historia: 'historia', foto: 'foto', video: 'video' };

// Entrada: [{ id, permalink?, timestamp, format?, media_product_type?, followers?, pillar?, hook_type?, hook_text?, insights: <respuesta de insights> }]
export function importInstagram(json, { observedAt, watchUnit } = {}) {
  const posts = [];
  const errors = [];
  const notes = [];
  if (!iso(observedAt)) return { posts, errors: ['falta --observed-at (fecha en que se leyeron las métricas)'], notes };
  if (watchUnit && !['ms', 's'].includes(watchUnit)) return { posts, errors: ['--watch-unit debe ser ms o s'], notes };
  if (!watchUnit) notes.push('sin --watch-unit: el tiempo medio de reproducción queda «no disponible» (la unidad de ig_reels_avg_watch_time no figura en la documentación leída)');
  asList(json).forEach((m, i) => {
    const line = i + 1;
    const fmt = IG_FORMATS[String(m.format ?? '').toLowerCase()] ?? (m.media_product_type === 'REELS' ? 'reel' : '');
    if (!fmt) { errors.push(`elemento ${line}: falta format (reel, carrusel, imagen, historia) o media_product_type REELS`); return; }
    if (m.parent_id) { errors.push(`elemento ${line}: es un hijo de un álbum y Instagram no entrega insights para esos elementos`); return; }
    const ins = m.insights;
    const watch = insightValue(ins, 'ig_reels_avg_watch_time');
    const rec = {
      platform: 'instagram', post_id: String(m.id ?? ''), url: m.permalink ?? '', format: fmt, published_at: iso(m.timestamp), observed_at: iso(observedAt), followers: num(m.followers),
      views: num(insightValue(ins, 'views')), reach: num(insightValue(ins, 'reach')), likes: num(insightValue(ins, 'likes')), comments: num(insightValue(ins, 'comments')),
      shares: num(insightValue(ins, 'shares')), saves: num(insightValue(ins, 'saved')), follows: num(insightValue(ins, 'follows')), profile_visits: num(insightValue(ins, 'profile_visits')),
      avg_watch_sec: watch !== null && watchUnit ? String(watchUnit === 'ms' ? watch / 1000 : watch) : '', pillar: m.pillar ?? '', hook_type: m.hook_type ?? '', hook_text: m.hook_text ?? '',
    };
    const out = rowToPost(rec, line);
    if (out.error) errors.push(out.error);
    else posts.push({ ...out.post, source: { method: 'archivo de la API oficial', provider: 'Instagram Graph API (cuenta propia)', extractedAt: out.post.observedAt } });
  });
  return { posts, errors, notes };
}

// Display API de TikTok: video/list o video/query. Solo da conteos públicos; guardados, retención, alcance y seguidores nuevos no existen en esa API.
export function importTikTok(json, { observedAt, followers } = {}) {
  const posts = [];
  const errors = [];
  const notes = ['la Display API solo entrega vistas, me gusta, comentarios y compartidos: el resto queda «no disponible» y el puntaje se calcula con menos componentes (menor confianza)'];
  if (!iso(observedAt)) return { posts, errors: ['falta --observed-at (fecha en que se leyeron las métricas)'], notes };
  asList(json).forEach((v, i) => {
    const line = i + 1;
    const rec = {
      platform: 'tiktok', post_id: String(v.id ?? ''), url: v.share_url ?? '', format: 'video', published_at: iso(v.create_time), observed_at: iso(observedAt), followers: num(followers),
      views: num(v.view_count), likes: num(v.like_count), comments: num(v.comment_count), shares: num(v.share_count), duration_sec: num(v.duration), pillar: v.pillar ?? '', hook_type: v.hook_type ?? '', hook_text: v.hook_text ?? '',
    };
    const out = rowToPost(rec, line);
    if (out.error) errors.push(out.error);
    else posts.push({ ...out.post, source: { method: 'archivo de la API oficial', provider: 'TikTok Display API (cuenta propia)', extractedAt: out.post.observedAt } });
  });
  return { posts, errors, notes };
}

// CSV con los nombres de columna del panel de la persona: --map "Visualizaciones=views,Alcance=reach". No se asume ningún formato de exportación.
export function remapHeader(csvText, mapping) {
  const pairs = Object.fromEntries(String(mapping).split(',').map((p) => p.split('=').map((s) => s.trim())).filter((p) => p.length === 2 && p[0] && p[1]));
  const nl = csvText.indexOf('\n');
  const head = (nl < 0 ? csvText : csvText.slice(0, nl)).replace(/\r$/, '');
  const cells = head.split(',').map((h) => pairs[h.trim().replace(/^"|"$/g, '')] ?? h);
  return cells.join(',') + (nl < 0 ? '' : csvText.slice(nl));
}
