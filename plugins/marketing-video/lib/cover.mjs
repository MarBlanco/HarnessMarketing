// Portada: fotogramas candidatos por impacto (sujeto grande, color vivo, buena exposición) y título con jerarquía:
// texto grande de pocas palabras, palabra clave resaltada con *asteriscos*, caja oscura para que se lea sobre cualquier imagen,
// y todo dentro de la zona central que la grilla de perfil sigue mostrando al recortar el video vertical.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, extname } from 'node:path';
import { run, round } from './util.mjs';
import { probe } from './catalog.mjs';
import { coverCandidates } from './best.mjs';

// Hipótesis a verificar cada trimestre: la grilla de perfil de Instagram muestra la portada recortada a 3:4 desde el centro.
export const GRID_RATIO = 3 / 4;
const WHITE = '&H00FFFFFF', YELLOW = '&H0000E6FF', BOX = '&H4D000000';

// #RRGGBB -> &HAABBGGRR de ASS (alpha 00 = opaco)
export function assColor(hex, alpha = 0) {
  const m = /^#([0-9A-Fa-f]{6})$/.exec(String(hex ?? ''));
  if (!m) return null;
  const [r, g, b] = [m[1].slice(0, 2), m[1].slice(2, 4), m[1].slice(4, 6)];
  return `&H${alpha.toString(16).toUpperCase().padStart(2, '0')}${b}${g}${r}`.toUpperCase();
}

// Estilo de portada a partir del bloque `visual` de brand.json; lo que falta usa el estilo por defecto.
export function coverStyle(visual = {}) {
  const opacity = typeof visual.boxOpacity === 'number' ? Math.min(1, visual.boxOpacity) : 0.7;
  return {
    text: assColor(visual.textColor) ?? WHITE,
    accent: assColor(visual.accentColor) ?? YELLOW,
    box: assColor(visual.boxColor, Math.round((1 - opacity) * 255)) ?? BOX,
    font: visual.font,
    position: ['arriba', 'centro', 'abajo'].includes(visual.titlePosition) ? visual.titlePosition : 'arriba',
  };
}

// «Velas *para regalar*» -> [{ w: 'Velas', hi: false }, { w: 'para', hi: true }, { w: 'regalar', hi: true }]
export function parseTitle(text) {
  const words = [];
  let hi = false;
  for (const tok of String(text).trim().split(/\s+/).filter(Boolean)) {
    let w = tok;
    if (w.startsWith('*')) { hi = true; w = w.slice(1); }
    const closes = w.endsWith('*');
    if (closes) w = w.slice(0, -1);
    if (w) words.push({ w, hi });
    if (closes) hi = false;
  }
  return words;
}

export function wrapWords(words, maxChars) {
  const lines = [];
  let cur = [];
  let len = 0;
  for (const x of words) {
    const add = (cur.length ? 1 : 0) + x.w.length;
    if (cur.length && len + add > maxChars) { lines.push(cur); cur = []; len = 0; }
    cur.push(x);
    len += (cur.length > 1 ? 1 : 0) + x.w.length;
  }
  if (cur.length) lines.push(cur);
  return lines;
}

// Medidas de la portada para un tamaño dado: tamaño de letra, caracteres por línea y franja vertical visible en la grilla.
export function coverLayout(W, H) {
  const fs = Math.round(H * 0.058);
  const maxChars = Math.max(6, Math.floor((0.86 * W) / (0.55 * fs)));
  const visibleH = Math.min(H, W / GRID_RATIO);
  const top = Math.round((H - visibleH) / 2), bottom = Math.round(top + visibleH);
  return { fs, maxChars, gridTop: top, gridBottom: bottom };
}

export function coverWarnings(text, W, H) {
  const { maxChars } = coverLayout(W, H);
  const words = parseTitle(text);
  const lines = wrapWords(words, maxChars);
  const w = [];
  if (!words.length) w.push('el título está vacío');
  if (words.length > 6) w.push(`${words.length} palabras: una portada se lee en un vistazo, mejor 2 a 5`);
  if (lines.length > 3) w.push(`${lines.length} líneas: máximo 3`);
  if (words.some((x) => x.w.length > maxChars)) w.push(`una palabra supera ${maxChars} caracteres y se sale del ancho`);
  if (!words.some((x) => x.hi) && words.length > 1) w.push('sin palabra resaltada: marcá la clave con *asteriscos*');
  return w;
}

export function coverAss(text, { width, height, font = 'Arial', style = coverStyle() }) {
  font = style.font ?? font;
  const { fs, maxChars, gridTop, gridBottom } = coverLayout(width, height);
  const lines = wrapWords(parseTitle(text), maxChars);
  const body = lines.map((l) => l.map((x) => `{\\c${x.hi ? style.accent : style.text}}${String(x.w).replace(/[{}\\]/g, '')}`).join(' ')).join('\\N');
  // bloque en el quinto superior de la franja visible en la grilla, sin pegarse a los bordes
  const lineH = fs * 1.35;
  const blockH = lines.length * lineH;
  const yMin = gridTop + Math.round(height * 0.05) + blockH / 2;
  const yMax = gridBottom - Math.round(height * 0.2) - blockH / 2;
  const frac = { arriba: 0.22, centro: 0.45, abajo: 0.7 }[style.position];
  const y = Math.round(Math.min(Math.max(gridTop + (gridBottom - gridTop) * frac, yMin), Math.max(yMin, yMax)));
  return [
    '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${width}`, `PlayResY: ${height}`, 'WrapStyle: 2', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Cover,${font},${fs},${style.text},${style.text},${style.box},${style.box},-1,0,0,0,100,100,0,0,3,${Math.round(fs * 0.18)},0,5,${Math.round(width * 0.07)},${Math.round(width * 0.07)},0,1`,
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    `Dialogue: 0,0:00:00.00,0:00:05.00,Cover,,0,0,0,,{\\an5\\pos(${Math.round(width / 2)},${y})}${body}`,
    '',
  ].join('\n');
}

function frameAt(path, when, vf, outPng, cwd) {
  const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file', '-ss', String(when), '-i', path, '-frames:v', '1', '-vf', vf, resolve(outPng)], { cwd });
  if (r.status !== 0) throw new Error(`ffmpeg no pudo armar la portada: ${r.stderr.trim().split('\n').pop()}`);
}

// candidates > 1: guarda las mejores N portadas como <nombre>-1.png, <nombre>-2.png... para elegir; si no, una sola.
export function makeCover(videoPath, outPng, { text, at, width, height, font = 'Arial', candidates = 1, visual } = {}) {
  const style = coverStyle(visual);
  const info = probe(videoPath);
  const path = info.path;
  const W = width ?? info.width ?? 1080, H = height ?? info.height ?? 1920;
  const times = at !== undefined ? [{ at }] : coverCandidates(path, { n: Math.max(1, candidates) });
  if (!times.length) throw new Error('no se pudo medir el video para elegir el fotograma');
  const dir = mkdtempSync(join(tmpdir(), 'mv-cover-'));
  try {
    let vf = `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`; // recorta al formato pedido sin deformar
    if (text) {
      writeFileSync(join(dir, 'c.ass'), coverAss(text, { width: W, height: H, font, style }));
      vf += ',ass=c.ass'; // ruta relativa y cwd en la carpeta temporal: evita escapar la unidad de Windows
    }
    const ext = extname(outPng) || '.png';
    const base = outPng.slice(0, outPng.length - ext.length);
    const outs = times.map((c, i) => {
      const file = times.length > 1 ? `${base}-${i + 1}${ext}` : outPng;
      frameAt(path, c.at, vf, file, dir);
      return { at: round(c.at, 2), out: resolve(file), score: c.score };
    });
    return { portadas: outs, avisos: text ? coverWarnings(text, W, H) : [] };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Prueba A/B de portada: dos portadas del mismo video que difieren en fotograma y en título.
// A usa el mejor fotograma con el título A; B usa otro fotograma (el siguiente mejor, separado en el tiempo) con el título B.
export function makeCoverAB(videoPath, outPng, { textA, textB, ...rest } = {}) {
  if (!textA || !textB) throw new Error('la prueba A/B necesita dos títulos (--text y --text-b)');
  if (textA.trim() === textB.trim()) throw new Error('los dos títulos son iguales: la prueba no compara nada');
  const path = probe(videoPath).path;
  const c = coverCandidates(path, { n: 2 });
  if (c.length < 2) throw new Error('el video no tiene dos fotogramas distintos suficientes para comparar');
  const ext = extname(outPng) || '.png';
  const base = outPng.slice(0, outPng.length - ext.length);
  const a = makeCover(path, `${base}-A${ext}`, { ...rest, text: textA, at: c[0].at });
  const b = makeCover(path, `${base}-B${ext}`, { ...rest, text: textB, at: c[1].at });
  return { A: { ...a.portadas[0], texto: textA }, B: { ...b.portadas[0], texto: textB }, avisos: [...a.avisos, ...b.avisos] };
}
