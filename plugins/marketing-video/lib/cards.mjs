// Piezas gráficas estáticas con la marca: cita y carrusel en PNG (feed 4:5, cuadrado o historia 9:16).
// Mismo motor que la portada (ffmpeg + subtítulos ASS): gratis, local y sin servicios. Toma colores y tipografía del bloque
// `visual` de brand.json y resalta la palabra clave con *asteriscos*. Renderiza el texto que ya aprobó una persona: no redacta.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assColor, parseTitle, wrapWords } from './cover.mjs';
import { run, safeMediaFile } from './util.mjs';

export const CARD_FORMATS = { feed: { width: 1080, height: 1350 }, square: { width: 1080, height: 1080 }, story: { width: 1080, height: 1920 } };
const HEX = /^#[0-9A-Fa-f]{6}$/;
const DEFAULTS = { bg: '#0b1020', text: '#ffffff', accent: '#38bdf8' };

export function cardStyle(visual = {}) {
  const pick = (v, d) => (HEX.test(v ?? '') ? v : d);
  return { bg: pick(visual.boxColor, DEFAULTS.bg), text: pick(visual.textColor, DEFAULTS.text), accent: pick(visual.accentColor, DEFAULTS.accent), font: typeof visual.font === 'string' && !/[,'"\\\r\n]/.test(visual.font) ? visual.font : 'Arial' };
}

const lin = (c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
const luminance = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * lin(n >> 16) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255); };
// Relación de contraste WCAG entre dos colores #RRGGBB (4,5 o más se considera legible para texto normal).
export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
}

export function cardLayout(width, height, text) {
  const n = String(text).replace(/\*/g, '').length;
  const fs = Math.round(width * (n <= 60 ? 0.085 : n <= 120 ? 0.068 : 0.054));
  return { fs, maxChars: Math.max(6, Math.floor((0.82 * width) / (0.52 * fs))), small: Math.round(width * 0.03), margin: Math.round(width * 0.07) };
}

export function cardWarnings(text, { width, height, style, withImage = false }) {
  const w = [];
  const words = parseTitle(text);
  const { maxChars, fs } = cardLayout(width, height, text);
  const lines = wrapWords(words, maxChars);
  if (!words.length) w.push('el texto está vacío');
  if (words.length > 40) w.push(`${words.length} palabras: una lámina lleva una idea, mejor menos de 30`);
  if (lines.length * fs * 1.3 > height * 0.78) w.push('el texto no entra en la lámina: acortalo o usá un formato más alto');
  if (words.some((x) => x.w.length > maxChars)) w.push(`una palabra supera ${maxChars} caracteres y se sale del ancho`);
  if (!withImage) {
    const c = contrastRatio(style.text, style.bg);
    if (c < 4.5) w.push(`contraste ${c}:1 entre el texto y el fondo (mínimo recomendado 4,5:1): cambiá los colores de la marca`);
    const a = contrastRatio(style.accent, style.bg);
    if (a < 3) w.push(`el color de acento tiene contraste ${a}:1 con el fondo: la palabra resaltada se perdería`);
  }
  return w;
}

export function cardAss(text, { width, height, style, footer, counter }) {
  const { fs, maxChars, small, margin } = cardLayout(width, height, text);
  const lines = wrapWords(parseTitle(text), maxChars);
  const clean = (s) => String(s).replace(/[{}\\\r\n]/g, ' ');
  const body = lines.map((l) => l.map((x) => `{\\c${x.hi ? assColor(style.accent) : assColor(style.text)}}${clean(x.w)}`).join(' ')).join('\\N');
  const ev = (an, x, y, color, txt) => `Dialogue: 0,0:00:00.00,0:00:05.00,Card,,0,0,0,,{\\an${an}\\pos(${x},${y})\\c${color}}${txt}`;
  return [
    '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${width}`, `PlayResY: ${height}`, 'WrapStyle: 2', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Card,${style.font},${fs},${assColor(style.text)},${assColor(style.text)},&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,5,${margin},${margin},0,1`,
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    `Dialogue: 0,0:00:00.00,0:00:05.00,Card,,0,0,0,,{\\an5\\pos(${Math.round(width / 2)},${Math.round(height / 2)})}${body}`,
    footer ? ev(1, margin, height - margin, assColor(style.text, 90), `{\\fs${small}}${clean(footer)}`) : '',
    counter ? ev(3, width - margin, height - margin, assColor(style.text, 90), `{\\fs${small}}${clean(counter)}`) : '',
    '',
  ].filter((l) => l !== '').join('\n');
}

// Una lámina. `background`: imagen opcional (se recorta al formato y se oscurece para que el texto se lea).
export function makeCard(outPng, { text, footer, counter, format = 'feed', background, visual } = {}) {
  const f = CARD_FORMATS[format];
  if (!f) throw new Error(`formato desconocido «${format}» (válidos: ${Object.keys(CARD_FORMATS).join(', ')})`);
  if (!String(text ?? '').trim()) throw new Error('falta el texto de la lámina');
  const style = cardStyle(visual);
  const { width, height } = f;
  const bgFile = background ? resolve(safeMediaFile(background)) : null;
  const avisos = cardWarnings(text, { width, height, style, withImage: Boolean(bgFile) });
  const dir = mkdtempSync(join(tmpdir(), 'mv-card-'));
  try {
    writeFileSync(join(dir, 'c.ass'), cardAss(text, { width, height, style, footer, counter }));
    const bar = Math.max(8, Math.round(height * 0.012));
    const vfTail = `drawbox=x=0:y=0:w=iw:h=${bar}:color=0x${style.accent.slice(1)}:t=fill,ass=c.ass`;
    const input = bgFile ? ['-i', bgFile] : ['-f', 'lavfi', '-i', `color=c=0x${style.bg.slice(1)}:s=${width}x${height}`];
    const vf = bgFile ? `scale=${width}:${height}:force_original_aspect_ratio=increase,crop=${width}:${height},drawbox=x=0:y=0:w=iw:h=ih:color=black@0.55:t=fill,${vfTail}` : vfTail;
    mkdirSync(resolve(outPng, '..'), { recursive: true });
    const r = run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-protocol_whitelist', 'file,lavfi', ...input, '-frames:v', '1', '-vf', vf, resolve(outPng)], { cwd: dir });
    if (r.status !== 0) throw new Error(`ffmpeg no pudo armar la lámina: ${r.stderr.trim().split('\n').pop()}`);
    return { out: resolve(outPng), width, height, avisos };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Carrusel: una lámina por texto, numeradas 01.png, 02.png… con contador «n/total» y un manifiesto con el texto de cada una.
export function makeCarousel(slides, outDir, { footer, format = 'feed', background, visual } = {}) {
  const list = (slides ?? []).map((s) => (typeof s === 'string' ? { text: s } : s)).filter((s) => String(s?.text ?? '').trim());
  if (list.length < 2 || list.length > 20) throw new Error(`un carrusel lleva entre 2 y 20 láminas (recibió ${list.length}); verificá el máximo vigente en la referencia de la plataforma`);
  const dir = resolve(outDir);
  mkdirSync(dir, { recursive: true });
  const pieces = list.map((s, i) => {
    const file = join(dir, `${String(i + 1).padStart(2, '0')}.png`);
    const r = makeCard(file, { text: s.text, footer: s.footer ?? footer, counter: `${i + 1}/${list.length}`, format, background: s.background ?? background, visual });
    return { n: i + 1, file: r.out, text: s.text.replace(/\*/g, ''), avisos: r.avisos };
  });
  const manifest = { format, slides: pieces.map(({ n, file, text, avisos }) => ({ n, file, text, textoAlternativo: text, avisos })), nota: 'Texto de cada lámina tal como lo aprobó una persona; el texto alternativo es un punto de partida, revisalo.' };
  writeFileSync(join(dir, 'carrusel.json'), JSON.stringify(manifest, null, 2));
  return { dir, pieces, manifest: join(dir, 'carrusel.json') };
}
