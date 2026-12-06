// marketing-intel · adaptador manual: Instagram, TikTok y YouTube a partir de lo que una persona ve y anota.
// Entrada CSV o JSON. Cada dato anotado es «real» (lo vio una persona en el panel o la app, con su fecha);
// una celda vacía es «no_disponible». No hay línea base ni consulta a ninguna plataforma.
import { noDisponible, real, toCount } from '../model.mjs';

export const COLUMNS = ['platform', 'url', 'title', 'channel', 'published_at', 'observed_at', 'views', 'likes', 'comments', 'shares', 'saves', 'subscribers', 'duration_sec', 'region', 'language', 'hashtags'];

const PATTERNS = {
  youtube: [/youtu\.be\/([\w-]{6,})/, /youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/)([\w-]{6,})/],
  instagram: [/instagram\.com\/(?:reel|reels|p|tv)\/([\w-]+)/],
  tiktok: [/tiktok\.com\/@[\w.-]+\/video\/(\d+)/, /tiktok\.com\/video\/(\d+)/],
};

export function parseVideoUrl(raw) {
  const text = String(raw ?? '').trim();
  if (!/^https:\/\//.test(text)) return null;
  for (const [platform, list] of Object.entries(PATTERNS)) {
    for (const re of list) {
      const m = re.exec(text);
      if (m) return { platform, platformVideoId: m[1] };
    }
  }
  return null;
}

// CSV simple con comillas dobles y comas; sin dependencias.
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const src = String(text).replace(new RegExp('^'+String.fromCharCode(0xfeff)), '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; } else if (ch === '"') quoted = false; else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

const isoOrNull = (v) => {
  const t = Date.parse(String(v ?? '').trim());
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

function rowToItem(r, line) {
  const parsed = parseVideoUrl(r.url);
  if (!parsed) return { error: `fila ${line}: URL no reconocida (${r.url || 'vacía'})` };
  if (r.platform && r.platform.toLowerCase() !== parsed.platform) return { error: `fila ${line}: la plataforma «${r.platform}» no coincide con la URL (${parsed.platform})` };
  const publishedAt = isoOrNull(r.published_at);
  const observedAt = isoOrNull(r.observed_at);
  if (!publishedAt) return { error: `fila ${line}: published_at inválida o vacía` };
  if (!observedAt) return { error: `fila ${line}: observed_at obligatoria (cuándo se anotaron las métricas)` };
  const metric = (v) => (toCount(String(v ?? '').replace(/[.\s]/g, '')) === null ? noDisponible('celda vacía o no numérica') : real(toCount(String(v).replace(/[.\s]/g, '')), 'ingreso manual'));
  const dur = toCount(r.duration_sec);
  const item = {
    id: `${parsed.platform}:${parsed.platformVideoId}`,
    platform: parsed.platform,
    platformVideoId: parsed.platformVideoId,
    url: r.url.trim(),
    ...(r.title ? { title: r.title } : {}),
    channel: { ...(r.channel ? { name: r.channel } : {}), subscribers: metric(r.subscribers) },
    publishedAt,
    durationSec: dur === null ? noDisponible('no anotada') : real(dur, 'ingreso manual'),
    ...(r.language ? { language: r.language } : {}),
    ...(/^[A-Za-z]{2}$/.test(r.region ?? '') ? { regionCode: r.region.toUpperCase() } : {}),
    hashtags: String(r.hashtags ?? '').split(/[;\s]+/).map((h) => h.replace(/^#/, '')).filter(Boolean),
    metrics: { views: metric(r.views), likes: metric(r.likes), comments: metric(r.comments), shares: metric(r.shares), saves: metric(r.saves) },
    source: { adapter: 'manual', provider: 'ingreso manual', method: 'manual', extractedAt: observedAt },
    retention: { expiresAt: null, policy: 'manual' },
    flags: ['sin_linea_base'],
  };
  return { item };
}

export function parseManual(text, { format = 'csv' } = {}) {
  const items = [];
  const errors = [];
  let records;
  if (format === 'json') {
    try {
      const data = JSON.parse(text);
      records = Array.isArray(data) ? data : [];
    } catch (err) {
      return { items, errors: [`JSON inválido: ${err.message}`] };
    }
  } else {
    const rows = parseCsv(text);
    const header = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
    const missing = ['url', 'published_at', 'observed_at'].filter((c) => !header.includes(c));
    if (missing.length) return { items, errors: [`faltan columnas obligatorias: ${missing.join(', ')}`] };
    records = rows.map((cells) => Object.fromEntries(header.map((h, i) => [h, (cells[i] ?? '').trim()])));
  }
  records.forEach((rec, i) => {
    const out = rowToItem(rec, i + 2);
    if (out.error) errors.push(out.error);
    else items.push(out.item);
  });
  return { items, errors };
}

export function createManualAdapter() {
  return {
    id: 'manual',
    platforms: ['youtube', 'instagram', 'tiktok'],
    retentionDays: null,
    capabilities: { search: false, getByIds: false, channelBaseline: false, comments: false, transcript: false },
    quota: () => ({ note: 'sin límites: es ingreso humano' }),
    parse: parseManual,
  };
}
