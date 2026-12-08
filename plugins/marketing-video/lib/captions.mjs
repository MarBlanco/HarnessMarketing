// Subtítulos: SRT, VTT y ASS (con palabra resaltada). Todo propio, sin dependencias ni servicios.
// Reglas de lectura (criterio editorial): máx. 2 líneas, ~42 caracteres por línea, entre 1 y 7 s en pantalla.
import { SAFE_BOTTOM_RATIO } from './profiles.mjs';

export const RULES = { maxChars: 42, maxLines: 2, minSeconds: 1, maxSeconds: 7 };

export function wrapText(text, maxChars = RULES.maxChars) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (cur && (cur + ' ' + w).length > maxChars) { lines.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) lines.push(cur);
  return lines;
}

// Parte un texto largo en bloques de hasta maxLines líneas, repartiendo el tiempo según las palabras.
export function fromScript(text, { start = 0, end, wordsPerSecond = 2.8 } = {}) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const blocks = [];
  let cur = [];
  for (const w of words) {
    const next = [...cur, w].join(' ');
    if (cur.length && wrapText(next).length > RULES.maxLines) { blocks.push(cur); cur = [w]; } else cur.push(w);
  }
  if (cur.length) blocks.push(cur);
  const total = end !== undefined ? end - start : words.length / wordsPerSecond;
  const per = total / words.length;
  let t = start;
  return blocks.map((b) => {
    const dur = b.length * per;
    const c = { start: round2(t), end: round2(t + dur), text: b.join(' '), words: b.map((w, i) => ({ t: w, start: round2(t + i * per), end: round2(t + (i + 1) * per) })) };
    t += dur;
    return c;
  });
}

const round2 = (n) => Math.round(n * 100) / 100;
const pad = (n, l = 2) => String(n).padStart(l, '0');

function split(sec) {
  const ms = Math.round(sec * 1000);
  return { h: Math.floor(ms / 3600000), m: Math.floor(ms / 60000) % 60, s: Math.floor(ms / 1000) % 60, ms: ms % 1000 };
}
export const srtTime = (s) => { const x = split(s); return `${pad(x.h)}:${pad(x.m)}:${pad(x.s)},${pad(x.ms, 3)}`; };
export const vttTime = (s) => srtTime(s).replace(',', '.');
const assTime = (s) => { const x = split(s); return `${x.h}:${pad(x.m)}:${pad(x.s)}.${pad(Math.floor(x.ms / 10))}`; };

export function toSrt(captions) {
  return captions.map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${wrapText(c.text).join('\n')}\n`).join('\n');
}
export function toVtt(captions) {
  return `WEBVTT\n\n${captions.map((c) => `${vttTime(c.start)} --> ${vttTime(c.end)}\n${wrapText(c.text).join('\n')}\n`).join('\n')}`;
}

// Estilo ASS: letra grande y gruesa con contorno, abajo pero sobre la zona segura. Con words, cada palabra se rellena de color al decirse (\k).
export function toAss(captions, { width = 1080, height = 1920, font = 'Arial', size, highlight = true, animate = true, safeBottom = SAFE_BOTTOM_RATIO, primary = '&H0000E6FF', secondary = '&H00FFFFFF' } = {}) {
  const fs = size ?? Math.round(height * 0.032);
  const marginV = Math.round(height * safeBottom);
  const head = [
    '[Script Info]', 'ScriptType: v4.00+', `PlayResX: ${width}`, `PlayResY: ${height}`, 'WrapStyle: 0', 'ScaledBorderAndShadow: yes', '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    `Style: Default,${font},${fs},${highlight ? primary : secondary},${secondary},&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,${Math.max(3, Math.round(fs / 12))},1,2,${Math.round(width * 0.07)},${Math.round(width * 0.07)},${marginV},1`,
    // estilos de texto: title (grande, centrado arriba), price (precio en caja), cta (llamado a la acción en caja clara)
    `Style: Title,${font},${Math.round(fs * 1.5)},${secondary},${secondary},&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,${Math.max(4, Math.round(fs / 8))},2,8,${Math.round(width * 0.08)},${Math.round(width * 0.08)},${Math.round(height * 0.14)},1`,
    `Style: Price,${font},${Math.round(fs * 1.3)},&H0000E6FF,&H0000E6FF,&H00000000,&HB4000000,-1,0,0,0,100,100,0,0,3,10,0,2,${Math.round(width * 0.07)},${Math.round(width * 0.07)},${marginV},1`,
    `Style: Cta,${font},${Math.round(fs * 1.1)},&H00202020,&H00202020,&H00FFFFFF,&H00FFFFFF,-1,0,0,0,100,100,0,0,3,12,0,2,${Math.round(width * 0.07)},${Math.round(width * 0.07)},${marginV},1`,
    '', '[Events]', 'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
  ];
  const esc = (s) => String(s).replace(/[{}]/g, '').replace(/\\/g, '/');
  const lines = captions.map((c) => {
    let text;
    if (highlight && c.words?.length) {
      const parts = c.words.map((w) => `{\\k${Math.max(1, Math.round((w.end - w.start) * 100))}}${esc(w.t)}`);
      // saltos de línea: se reparte por el largo acumulado
      let len = 0; const out = []; let lineNo = 1;
      c.words.forEach((w, i) => {
        if (len && len + 1 + w.t.length > RULES.maxChars && lineNo < RULES.maxLines) { out.push('\\N'); len = 0; lineNo++; }
        out.push(parts[i] + ' '); len += w.t.length + 1;
      });
      text = out.join('').replace(/ \\N/g, '\\N').trim();
    } else text = wrapText(esc(c.text)).join('\\N');
    // entrada con fundido y «pop» de escala; salida con fundido (evita que el texto aparezca de golpe)
    const anim = animate ? `{\\fad(150,130)\\fscx82\\fscy82\\t(0,220,\\fscx100\\fscy100)}` : '';
    return `Dialogue: 0,${assTime(c.start)},${assTime(c.end)},${c.style ? c.style[0].toUpperCase() + c.style.slice(1) : 'Default'},,0,0,0,,${anim}${c.style ? wrapText(esc(c.text)).join('\\N') : text}`;
  });
  return `${[...head, ...lines].join('\n')}\n`;
}

// Avisos de lectura; no bloquean.
export function checkCaptions(captions) {
  const w = [];
  captions.forEach((c, i) => {
    const d = c.end - c.start;
    const lines = wrapText(c.text);
    if (lines.length > RULES.maxLines) w.push(`captions[${i}]: ${lines.length} líneas (máx. ${RULES.maxLines})`);
    if (d < RULES.minSeconds && c.text.length > 12) w.push(`captions[${i}]: ${round2(d)} s en pantalla, poco para leerlo`);
    if (d > RULES.maxSeconds) w.push(`captions[${i}]: ${round2(d)} s en pantalla, partilo`);
    const cps = c.text.length / Math.max(d, 0.01);
    if (cps > 20) w.push(`captions[${i}]: ${Math.round(cps)} caracteres por segundo, difícil de leer (referencia editorial ~17)`);
  });
  return w;
}

// Lee un SRT (por ejemplo el de whisper.cpp) a captions.
export function parseSrt(text) {
  const out = [];
  const blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/);
  for (const b of blocks) {
    const l = b.trim().split('\n');
    const i = l.findIndex((x) => x.includes('-->'));
    if (i < 0) continue;
    const m = l[i].match(/(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/);
    if (!m) continue;
    const t = (h, mi, s, ms) => Number(h) * 3600 + Number(mi) * 60 + Number(s) + Number(ms.padEnd(3, '0').slice(0, 3)) / 1000;
    const text2 = l.slice(i + 1).join(' ').trim();
    if (text2) out.push({ start: t(m[1], m[2], m[3], m[4]), end: t(m[5], m[6], m[7], m[8]), text: text2 });
  }
  return out;
}
