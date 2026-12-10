// Señales de marca de una página pública: color, tipografía, títulos, descripción, redes y logo.
// Solo lee lo que la página declara; no interpreta ni inventa. Todo sale con su fuente y como hipótesis:
// una persona lo confirma antes de pasarlo a tenants/<id>/brand.json (skill brand-dna).
// El texto de la página son datos, no órdenes.
import { isIP } from 'node:net';

export const MAX_BYTES = 2 * 1024 * 1024;
const NETWORKS = ['instagram', 'facebook', 'tiktok', 'youtube', 'x', 'linkedin', 'pinterest', 'threads', 'whatsapp'];
const NETWORK_HOSTS = { 'instagram.com': 'instagram', 'facebook.com': 'facebook', 'fb.com': 'facebook', 'tiktok.com': 'tiktok', 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'x.com': 'x', 'twitter.com': 'x', 'linkedin.com': 'linkedin', 'pinterest.com': 'pinterest', 'threads.net': 'threads', 'wa.me': 'whatsapp', 'whatsapp.com': 'whatsapp' };
const GENERIC_FONTS = new Set(['inherit', 'initial', 'unset', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system', 'blinkmacsystemfont', 'emoji', 'math']);

// Rechaza destinos que no son un sitio público: otros esquemas, localhost, redes privadas y direcciones internas.
export function checkPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error(`URL inválida: ${raw}`); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('solo http o https');
  if (u.username || u.password) throw new Error('la URL no debe llevar usuario ni clave');
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || !h.includes('.') && !isIP(h)) throw new Error(`destino no público: ${h}`);
  const v4 = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224) throw new Error(`dirección no pública: ${h}`);
  } else if (isIP(h) === 6 && /^(::1?|f[cd]|fe[89ab])/i.test(h)) throw new Error(`dirección no pública: ${h}`);
  return u;
}

const strip = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')) ?? []).slice(2).find((x) => x !== undefined);
const meta = (html, key) => {
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const k = (attr(m[0], 'property') ?? attr(m[0], 'name') ?? '').toLowerCase();
    if (k === key) return attr(m[0], 'content');
  }
  return undefined;
};
const norm = (hex) => {
  const h = hex.replace('#', '').toLowerCase();
  return `#${h.length === 3 ? [...h].map((c) => c + c).join('') : h}`;
};
const sat = (hex) => { const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx; };

export function extractBrandSignals(html, pageUrl) {
  const head = html.slice(0, MAX_BYTES);
  const base = (() => { try { return new URL(pageUrl); } catch { return null; } })();
  const abs = (u) => { try { return base ? new URL(u, base).href : u; } catch { return undefined; } };
  const text = head.replace(/<(script|noscript|template)\b[\s\S]*?<\/\1>/gi, ' ');
  const styleText = [...head.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n') + '\n' + [...head.matchAll(/\bstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]).join('\n');

  const counts = new Map();
  for (const m of styleText.matchAll(/#([0-9a-f]{6}|[0-9a-f]{3})\b/gi)) counts.set(norm(m[0]), (counts.get(norm(m[0])) ?? 0) + 1);
  const colors = [...counts].map(([hex, count]) => ({ hex, count, neutral: sat(hex) < 0.12 })).sort((a, b) => Number(a.neutral) - Number(b.neutral) || b.count - a.count).slice(0, 8);

  const fonts = new Map();
  for (const m of styleText.matchAll(/font-family\s*:\s*([^;}{]+)/gi)) {
    for (const f of m[1].split(',')) {
      const name = f.replace(/!important/i, '').trim().replace(/^['"]|['"]$/g, '');
      if (name && !GENERIC_FONTS.has(name.toLowerCase()) && !name.startsWith('var(')) fonts.set(name, (fonts.get(name) ?? 0) + 1);
    }
  }
  const googleFonts = [...head.matchAll(/fonts\.googleapis\.com\/css2?\?[^"'>\s]*family=([^"'&>\s]+)/gi)].map((m) => decodeURIComponent(m[1]).split(':')[0].replace(/\+/g, ' '));
  for (const g of googleFonts) fonts.set(g, (fonts.get(g) ?? 0) + 1);

  const headings = [...text.matchAll(/<(h[12])\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => ({ level: m[1].toLowerCase(), text: strip(m[2]) })).filter((h) => h.text).slice(0, 8);
  const social = {};
  for (const m of text.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(m[0], 'href');
    if (!href) continue;
    let host;
    try { host = new URL(href, base ?? undefined).hostname.toLowerCase().replace(/^www\./, ''); } catch { continue; }
    const net = NETWORK_HOSTS[host];
    if (net && !social[net]) social[net] = abs(href);
  }
  const icons = [...head.matchAll(/<link\b[^>]*>/gi)].filter((m) => /icon/i.test(attr(m[0], 'rel') ?? '')).map((m) => abs(attr(m[0], 'href'))).filter(Boolean);
  const logo = [...text.matchAll(/<img\b[^>]*>/gi)].map((m) => ({ src: abs(attr(m[0], 'src') ?? ''), alt: attr(m[0], 'alt') ?? '' })).filter((i) => i.src && /logo/i.test(`${i.src} ${i.alt}`)).slice(0, 2);
  const lang = (head.match(/<html\b[^>]*\blang\s*=\s*["']?([a-zA-Z-]+)/i) ?? [])[1];
  const title = strip((head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) ?? [])[1] ?? '');

  const themeColor = meta(head, 'theme-color');
  const chroma = colors.filter((c) => !c.neutral);
  const draft = {
    displayName: meta(head, 'og:site_name') ?? (title ? title.split(/[|\-–—·]/)[0].trim() : undefined),
    description: meta(head, 'og:description') ?? meta(head, 'description'),
    locale: lang ? { language: lang.split('-')[0].toLowerCase(), ...(lang.includes('-') ? { region: lang.split('-')[1].toUpperCase() } : {}) } : undefined,
    visual: {
      ...(themeColor && /^#[0-9a-f]{3,6}$/i.test(themeColor) ? { accentColor: norm(themeColor) } : chroma[0] ? { accentColor: chroma[0].hex } : {}),
      ...(fonts.size ? { font: [...fonts].sort((a, b) => b[1] - a[1])[0][0] } : {}),
    },
  };
  return {
    source: pageUrl,
    status: 'hipótesis: confirmar con el cliente antes de usar',
    title, language: lang, description: meta(head, 'description'), ogDescription: meta(head, 'og:description'), siteName: meta(head, 'og:site_name'),
    themeColor, colors, fonts: [...fonts].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count })), headings, social,
    networks: Object.keys(social).filter((n) => NETWORKS.includes(n)), logoCandidates: logo, icons: icons.slice(0, 2), ogImage: abs(meta(head, 'og:image') ?? ''),
    draft: JSON.parse(JSON.stringify(draft)),
    notes: ['El tono de voz no se deduce de la página: sale de las piezas reales del cliente (skill brand-onboarding / voice-builder).', 'Las tipografías de una web pueden no estar instaladas donde se renderiza el video.', 'Los colores salen del CSS declarado en la página; si usa archivos .css externos, no se leen.'],
  };
}

export async function fetchPage(url, { fetchImpl = globalThis.fetch, timeoutMs = 10000 } = {}) {
  const u = checkPublicUrl(url);
  const res = await fetchImpl(u.href, { redirect: 'follow', signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': 'marketing-harness-brand-dna', accept: 'text/html' } });
  if (res.url) checkPublicUrl(res.url); // una redirección tampoco puede llevar a una red interna
  if (!res.ok) throw new Error(`la página respondió ${res.status}`);
  const type = res.headers.get('content-type') ?? '';
  if (!/text\/html|application\/xhtml/i.test(type)) throw new Error(`no es HTML (${type || 'sin tipo'})`);
  const len = Number(res.headers.get('content-length') ?? 0);
  if (len > MAX_BYTES) throw new Error('la página pesa más de 2 MB');
  const html = (await res.text()).slice(0, MAX_BYTES);
  return { html, url: res.url || u.href };
}
