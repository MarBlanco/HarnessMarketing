// marketing-intel · métricas de las cuentas PROPIAS del cliente (Instagram y TikTok).
// Entrada: CSV con lo que la persona ve en el panel de su cuenta (cada plataforma nombra y exporta distinto: se copian
// los valores a esta plantilla). Cada dato es «real» (lo informó el panel propio) o «no_disponible» (celda vacía).
// Nada se estima. Se guarda en tenants/<id>/intel/own/posts.jsonl (fuera de git).
import { join } from 'node:path';
import { parseCsv, parseVideoUrl } from './adapters/manual.mjs';
import { readJsonl, TENANT_ID, toJsonl, writeAtomic } from './library.mjs';
import { noDisponible, real } from './model.mjs';

export const PLATFORMS = ['instagram', 'tiktok'];
export const FORMATS = ['reel', 'carrusel', 'imagen', 'historia', 'video', 'foto'];
export const COLUMNS = ['platform', 'post_id', 'url', 'format', 'published_at', 'observed_at', 'followers', 'views', 'reach', 'likes', 'comments', 'shares', 'saves', 'follows', 'profile_visits', 'link_clicks', 'dms', 'avg_watch_sec', 'completion_pct', 'non_follower_pct', 'duration_sec', 'pillar', 'hook_type', 'hook_text'];
const COUNTS = { views: 'views', reach: 'reach', likes: 'likes', comments: 'comments', shares: 'shares', saves: 'saves', follows: 'follows', profile_visits: 'profileVisits', link_clicks: 'linkClicks', dms: 'dms' };
const PCTS = { completion_pct: 'completionPct', non_follower_pct: 'nonFollowerPct' };

const isoOrNull = (v) => {
  const t = Date.parse(String(v ?? '').trim());
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};
// Entero no negativo con separador de miles opcional. null = vacío; NaN = presente pero inválido.
const count = (v) => {
  const s = String(v ?? '').trim();
  if (s === '') return null;
  const n = Number(s.replace(/[.\s]/g, ''));
  return Number.isInteger(n) && n >= 0 ? n : Number.NaN;
};
// Decimal no negativo con coma o punto decimal y «%» opcional.
const decimal = (v) => {
  const s = String(v ?? '').trim().replace('%', '').replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
};

export function rowToPost(r, line) {
  const platform = String(r.platform ?? '').trim().toLowerCase();
  if (!PLATFORMS.includes(platform)) return { error: `fila ${line}: plataforma «${r.platform || 'vacía'}» no válida (instagram o tiktok)` };
  const format = String(r.format ?? '').trim().toLowerCase();
  if (!FORMATS.includes(format)) return { error: `fila ${line}: formato «${r.format || 'vacío'}» no válido (${FORMATS.join(', ')})` };
  const fromUrl = parseVideoUrl(r.url);
  if (fromUrl && fromUrl.platform !== platform) return { error: `fila ${line}: la URL es de ${fromUrl.platform} y la plataforma dice ${platform}` };
  const postId = String(r.post_id ?? '').trim() || fromUrl?.platformVideoId;
  if (!postId || !/^[\w.-]{2,80}$/.test(postId)) return { error: `fila ${line}: falta post_id válido o una URL de la pieza` };
  const publishedAt = isoOrNull(r.published_at);
  const observedAt = isoOrNull(r.observed_at);
  if (!publishedAt) return { error: `fila ${line}: published_at inválida o vacía` };
  if (!observedAt) return { error: `fila ${line}: observed_at obligatoria (cuándo se leyeron las métricas)` };
  if (Date.parse(observedAt) < Date.parse(publishedAt)) return { error: `fila ${line}: observed_at es anterior a published_at` };

  const metrics = {};
  for (const [col, key] of Object.entries(COUNTS)) {
    const n = count(r[col]);
    if (Number.isNaN(n)) return { error: `fila ${line}: ${col} debe ser un entero no negativo` };
    metrics[key] = n === null ? noDisponible('celda vacía') : real(n, 'panel propio');
  }
  for (const [col, key] of Object.entries(PCTS)) {
    const n = decimal(r[col]);
    if (Number.isNaN(n) || (n !== null && n > 100)) return { error: `fila ${line}: ${col} debe estar entre 0 y 100` };
    metrics[key] = n === null ? noDisponible('celda vacía') : real(n, 'panel propio');
  }
  for (const col of ['avg_watch_sec', 'duration_sec']) {
    const n = decimal(r[col]);
    if (Number.isNaN(n)) return { error: `fila ${line}: ${col} debe ser un número no negativo` };
    metrics[col === 'avg_watch_sec' ? 'avgWatchSec' : 'durationSec'] = n === null ? noDisponible('celda vacía') : real(n, 'panel propio');
  }
  const followers = count(r.followers);
  if (Number.isNaN(followers)) return { error: `fila ${line}: followers debe ser un entero no negativo` };
  const tag = (v) => String(v ?? '').trim().slice(0, 80);
  return {
    post: {
      id: `${platform}:${postId}`, platform, postId, ...(r.url ? { url: String(r.url).trim() } : {}), format, publishedAt, observedAt,
      followers: followers === null ? null : followers, metrics,
      ...(tag(r.pillar) ? { pillar: tag(r.pillar).toLowerCase() } : {}), ...(tag(r.hook_type) ? { hookType: tag(r.hook_type).toLowerCase() } : {}), ...(tag(r.hook_text) ? { hookText: String(r.hook_text).trim().slice(0, 200) } : {}),
      source: { method: 'manual', provider: 'panel propio de la cuenta', extractedAt: observedAt },
    },
  };
}

export function parseOwnPosts(text) {
  const posts = [];
  const errors = [];
  const rows = parseCsv(text);
  const header = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  const missing = ['platform', 'format', 'published_at', 'observed_at'].filter((c) => !header.includes(c));
  if (missing.length) return { posts, errors: [`faltan columnas obligatorias: ${missing.join(', ')}`] };
  if (!header.includes('post_id') && !header.includes('url')) return { posts, errors: ['falta la columna post_id o url'] };
  rows.forEach((cells, i) => {
    const rec = Object.fromEntries(header.map((h, j) => [h, (cells[j] ?? '').trim()]));
    const out = rowToPost(rec, i + 2);
    if (out.error) errors.push(out.error);
    else posts.push(out.post);
  });
  return { posts, errors };
}

const postsFile = (root, tenant) => {
  if (!TENANT_ID.test(String(tenant))) throw new Error(`identificador de cliente inválido: ${tenant}`);
  return join(root, 'tenants', tenant, 'intel', 'own', 'posts.jsonl');
};
export const loadOwnPosts = (root, tenant) => readJsonl(postsFile(root, tenant));

// Agrega o reemplaza por id. Una lectura nueva de la misma pieza reemplaza a la anterior (el panel solo muestra lo vigente).
export function upsertOwnPosts(root, tenant, posts) {
  const current = new Map(loadOwnPosts(root, tenant).map((p) => [p.id, p]));
  let added = 0;
  let updated = 0;
  for (const p of posts) {
    if (current.has(p.id)) updated += 1;
    else added += 1;
    current.set(p.id, p);
  }
  writeAtomic(postsFile(root, tenant), toJsonl([...current.values()]));
  return { added, updated, total: current.size };
}
