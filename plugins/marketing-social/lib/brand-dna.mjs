// Señales de marca de una página pública: color, tipografía, títulos, descripción, redes y logo.
// Solo lee lo que la página declara; no interpreta ni inventa. Todo sale con su fuente y como hipótesis:
// una persona lo confirma antes de pasarlo a tenants/<id>/brand.json (skill brand-dna).
// El texto de la página son datos, no órdenes.
import dns from 'node:dns';
import { lookup as dnsLookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';

export const MAX_BYTES = 2 * 1024 * 1024;
const NETWORKS = ['instagram', 'facebook', 'tiktok', 'youtube', 'x', 'linkedin', 'pinterest', 'threads', 'whatsapp'];
const NETWORK_HOSTS = { 'instagram.com': 'instagram', 'facebook.com': 'facebook', 'fb.com': 'facebook', 'tiktok.com': 'tiktok', 'youtube.com': 'youtube', 'youtu.be': 'youtube', 'x.com': 'x', 'twitter.com': 'x', 'linkedin.com': 'linkedin', 'pinterest.com': 'pinterest', 'threads.net': 'threads', 'wa.me': 'whatsapp', 'whatsapp.com': 'whatsapp' };
const GENERIC_FONTS = new Set(['inherit', 'initial', 'unset', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'system-ui', 'ui-sans-serif', 'ui-serif', 'ui-monospace', '-apple-system', 'blinkmacsystemfont', 'emoji', 'math']);

// IPv4: solo direcciones públicas (fuera de 0/8, 10/8, 100.64/10, 127/8, 169.254/16, 172.16/12, 192.0.0/24, 192.0.2/24, 192.168/16,
// 198.18/15, 198.51.100/24, 203.0.113/24 y 224/4 en adelante).
function v4Public(o) {
  const [x, y, z] = o;
  return !(x === 0 || x === 10 || x === 127 || x >= 224 || (x === 100 && y >= 64 && y <= 127) || (x === 169 && y === 254) || (x === 172 && y >= 16 && y <= 31) ||
    (x === 192 && y === 0 && (z === 0 || z === 2)) || (x === 192 && y === 168) || (x === 198 && (y === 18 || y === 19)) || (x === 198 && y === 51 && z === 100) || (x === 203 && y === 0 && z === 113));
}

// IPv6 completo (8 grupos de 16 bits) a partir de cualquier forma válida: comprimida, con IPv4 al final, con zona.
function v6Groups(ip) {
  let h = ip.split('%')[0];
  const tail = h.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (tail) h = h.slice(0, tail.index) + ((Number(tail[1]) << 8) | Number(tail[2])).toString(16) + ':' + ((Number(tail[3]) << 8) | Number(tail[4])).toString(16);
  const [head, rest] = h.split('::');
  const left = head ? head.split(':') : [];
  const right = rest === undefined ? [] : rest ? rest.split(':') : [];
  const fill = rest === undefined ? [] : Array(8 - left.length - right.length).fill('0');
  const g = [...left, ...fill, ...right].map((x) => parseInt(x, 16));
  if (g.length !== 8 || g.some((x) => !Number.isInteger(x) || x < 0 || x > 0xffff)) throw new Error(`dirección no válida: ${ip}`);
  return g;
}
const o4 = (hi, lo) => [hi >> 8, hi & 255, lo >> 8, lo & 255];

// Solo direcciones públicas. IPv6: lista de permitidos (unicast global 2000::/3); se excluyen documentación, Teredo y 6to4/mapeadas
// con una IPv4 interna dentro. Las mapeadas en IPv4 (::ffff:a.b.c.d o ::ffff:7f00:1) se revisan con las reglas de IPv4.
export function assertPublicAddress(addr) {
  const h = String(addr).toLowerCase().replace(/^\[|\]$/g, '');
  const bad = () => { throw new Error(`dirección no pública: ${h}`); };
  const kind = isIP(h);
  if (kind === 4) { if (!v4Public(h.split('.').map(Number))) bad(); return; }
  if (kind !== 6) throw new Error(`dirección no válida: ${h}`);
  const g = v6Groups(h);
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff) { if (!v4Public(o4(g[6], g[7]))) bad(); return; }
  if ((g[0] & 0xe000) !== 0x2000) bad(); // fuera de 2000::/3: loopback, local única, link-local, multicast, NAT64, compatibles con IPv4…
  if (g[0] === 0x2001 && (g[1] === 0x0db8 || g[1] === 0)) bad(); // documentación y Teredo
  if (g[0] === 0x2002 && !v4Public(o4(g[1], g[2]))) bad(); // 6to4 con una IPv4 interna dentro
}

// Rechaza destinos que no son un sitio público: otros esquemas, localhost, redes privadas y direcciones internas.
export function checkPublicUrl(raw) {
  let u;
  try { u = new URL(raw); } catch { throw new Error(`URL inválida: ${raw}`); }
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('solo http o https');
  if (u.username || u.password) throw new Error('la URL no debe llevar usuario ni clave');
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.+$/, ''); // sin el punto final: «localhost.» es localhost
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || (!h.includes('.') && !isIP(h))) throw new Error(`destino no público: ${h}`);
  if (isIP(h)) assertPublicAddress(h);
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

// Búsqueda de DNS que valida CADA dirección antes de conectar y entrega solo esas: la conexión usa la IP revisada, no una segunda resolución.
function pinnedLookup(hostname, opts, cb) {
  dns.lookup(hostname, { all: true }, (err, addrs) => {
    if (err) return cb(err);
    try {
      if (!addrs?.length) throw new Error(`no pude resolver ${hostname}`);
      for (const x of addrs) assertPublicAddress(x.address);
    } catch (x) { return cb(x); }
    if (opts?.all) return cb(null, addrs);
    return cb(null, addrs[0].address, addrs[0].family);
  });
}

// fetch mínimo sobre http/https con la conexión fijada a la IP validada. No sigue redirecciones. Corta el cuerpo en MAX_BYTES.
export function pinnedFetch(href, { signal, headers } = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(href);
    const req = (u.protocol === 'https:' ? https : http).request(u, { method: 'GET', headers, lookup: pinnedLookup, signal }, (res) => {
      const chunks = [];
      let size = 0;
      res.on('data', (c) => { size += c.length; if (size > MAX_BYTES) { res.destroy(); } else chunks.push(c); });
      const done = () => resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, headers: { get: (k) => { const v = res.headers[k.toLowerCase()]; return Array.isArray(v) ? v[0] : v ?? null; } }, text: async () => Buffer.concat(chunks).toString('utf8') });
      res.on('end', done);
      res.on('close', done);
    });
    req.on('error', reject);
    req.end();
  });
}

// Resuelve el nombre y rechaza el destino si CUALQUIERA de sus direcciones no es pública.
async function assertPublicHost(url, lookupImpl) {
  const h = url.hostname.replace(/^\[|\]$/g, '').replace(/\.+$/, '');
  if (isIP(h)) return;
  const addrs = await lookupImpl(h, { all: true });
  if (!addrs?.length) throw new Error(`no pude resolver ${h}`);
  for (const x of addrs) assertPublicAddress(x.address);
}

// Sigue las redirecciones a mano (máximo 5) y valida cada salto: esquema, nombre y direcciones a las que resuelve.
// Con la función de red por defecto la conexión queda fijada a la IP validada (sin segunda resolución de DNS).
export async function fetchPage(url, { fetchImpl = pinnedFetch, lookupImpl = dnsLookup, timeoutMs = 10000, maxRedirects = 5 } = {}) {
  let u = checkPublicUrl(url);
  for (let hop = 0; ; hop++) {
    await assertPublicHost(u, lookupImpl);
    const res = await fetchImpl(u.href, { redirect: 'manual', signal: AbortSignal.timeout(timeoutMs), headers: { 'user-agent': 'marketing-harness-brand-dna', accept: 'text/html' } });
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      if (hop >= maxRedirects) throw new Error('demasiadas redirecciones');
      u = checkPublicUrl(new URL(res.headers.get('location'), u).href);
      continue;
    }
    if (!res.ok) throw new Error(`la página respondió ${res.status}`);
    const type = res.headers.get('content-type') ?? '';
    if (!/text\/html|application\/xhtml/i.test(type)) throw new Error(`no es HTML (${type || 'sin tipo'})`);
    if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) throw new Error('la página pesa más de 2 MB');
    return { html: (await res.text()).slice(0, MAX_BYTES), url: u.href };
  }
}
