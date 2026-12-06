// marketing-intel · análisis audiovisual de piezas PROPIAS o de archivos que la persona tiene: gancho, cortes, ritmo del habla y llamado a la acción.
// Entradas: subtítulos SRT o VTT (la transcripción la aporta la persona; aquí no hay reconocimiento de voz) y, si hay ffmpeg, un archivo de video local.
// No se descarga ningún video. Todo lo que sale de una regla simple se rotula «heuristica»: es una pista, no un hecho.
import { spawnSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { median } from './model.mjs';

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const round1 = (n) => Math.round(n * 10) / 10;

function timeToSec(t) {
  const m = String(t).trim().replace(',', '.').match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?$/);
  if (!m) return null;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + (m[4] ? Number(m[4].padEnd(3, '0')) / 1000 : 0);
}

// Subtítulos SRT o VTT → [{ start, end, text }]. Se ignoran cabecera, notas y estilos de VTT, y las etiquetas de formato.
export function parseCaptions(text) {
  const segs = [];
  const blocks = String(text ?? '').replace(/\r/g, '').replace(/^﻿/, '').split(/\n{2,}/);
  for (const b of blocks) {
    const lines = b.split('\n').map((l) => l.trim()).filter(Boolean);
    const i = lines.findIndex((l) => l.includes('-->'));
    if (i < 0) continue;
    const [a, rest] = lines[i].split('-->');
    const start = timeToSec(a);
    const end = timeToSec(String(rest).trim().split(/\s+/)[0]);
    if (start === null || end === null || end < start) continue;
    const body = lines.slice(i + 1).join(' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    if (body) segs.push({ start, end, text: body });
  }
  return segs.sort((x, y) => x.start - y.start);
}

// Salida de ffmpeg con el filtro showinfo: cada fotograma elegido imprime «pts_time:<segundos>». Depende de la versión de ffmpeg.
export function parseSceneTimes(output) {
  return [...String(output ?? '').matchAll(/pts_time:([0-9]+(?:\.[0-9]+)?)/g)].map((m) => Number(m[1])).filter((n) => n > 0).sort((a, b) => a - b);
}

export function ffmpegAvailable() {
  const r = spawnSync('ffprobe', ['-version'], { encoding: 'utf8' });
  return r.status === 0;
}

// Duración y cortes de un archivo local. El umbral de escena es una decisión (0,3 por defecto) y cambia lo que se cuenta como corte.
// Solo archivos locales: una URL o un protocolo (http:, concat:, subfile:, etc.) haría que ffmpeg lea de la red o de otros archivos.
export function safeLocalFile(file) {
  const s = String(file ?? '');
  if (!s || s.startsWith('-') || /^[a-z][a-z0-9+.-]+:/i.test(s) || s.includes('\0')) return null;
  const abs = resolve(s);
  try { if (!statSync(abs).isFile()) return null; } catch { return null; }
  return abs.replace(/\\/g, '/');
}

export function probeVideo(file, { threshold = 0.3 } = {}) {
  const abs = safeLocalFile(file);
  if (!abs) return { error: 'ffprobe: el archivo no existe, no es un archivo local o parece una URL o un protocolo' };
  if (!(Number(threshold) > 0 && Number(threshold) < 1)) return { error: 'ffmpeg: el umbral de escena debe estar entre 0 y 1' };
  const input = ['-protocol_whitelist', 'file', '-i', `file:${abs}`];
  const d = spawnSync('ffprobe', ['-v', 'error', '-protocol_whitelist', 'file', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', `file:${abs}`], { encoding: 'utf8' });
  const durationSec = d.status === 0 ? Number(d.stdout.trim()) : NaN;
  if (!Number.isFinite(durationSec) || durationSec <= 0) return { error: 'ffprobe no pudo leer la duración del archivo' };
  const s = spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...input, '-an', '-vf', `select='gt(scene,${threshold})',showinfo`, '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (s.status !== 0) return { error: 'ffmpeg no pudo analizar las escenas' };
  return { durationSec: round1(durationSec), cuts: parseSceneTimes(`${s.stdout}${s.stderr}`), threshold };
}

const HOOK_RULES = [
  ['pregunta', (t) => /[?¿]/.test(t)],
  ['numero', (t) => /^\s*(\d+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\s+(cosas|razones|pasos|formas|maneras|errores|trucos|ideas|tips|motivos)/.test(norm(t)) || /^\s*\d/.test(t)],
  ['negacion', (t) => /^\s*(no |nunca |deja de |para de |stop |don.t |never )/.test(norm(t))],
  ['promesa', (t) => /^\s*(como |aprende |descubri |te muestro |te enseno |how to |learn )/.test(norm(t))],
  ['historia', (t) => /^\s*(ayer |hoy |hace |un dia |cuando |el otro dia |yesterday |last )/.test(norm(t))],
];
export const HOOK_TYPES = [...HOOK_RULES.map((r) => r[0]), 'afirmacion'];
export const classifyHook = (text) => (HOOK_RULES.find(([, f]) => f(text)) ?? ['afirmacion'])[0];

const CTA_RULES = [
  ['enlace', /(link|enlace|vinculo) (en|de) (la |mi |nuestra )?(bio|perfil|biografia)|link in bio|linktree/],
  ['comprar', /\b(compra|comprala|compralo|compralo|reserva|reservala|pedi|pedilo|conseguilo|consegui|sacá|saca) (ya|ahora|hoy|tu|el|la|los|las|turno|lugar)|shop now|buy now|book now/],
  ['escribir', /\b(escribinos|escribime|escribanos|escribenos|mandanos|mandame|enviame|envianos|hablanos|contactanos|consultanos|dm|mensaje directo|whatsapp)\b|send us a message|dm us/],
  ['comentar', /\b(comenta|comentanos|comentame|dejanos un comentario|escribi en los comentarios|comment)\b/],
  ['seguir', /\b(segui|seguinos|seguime|seguime|sigueme|siguenos|follow)\b/],
  ['guardar', /\b(guarda|guardalo|guardala|guardate|save this|save it)\b/],
  ['compartir', /\b(comparti|comparte|compartilo|compartila|mandaselo|mandasela|enviaselo|share)\b/],
];
export const CTA_TYPES = CTA_RULES.map((r) => r[0]);

// Primer llamado a la acción que aparezca en los subtítulos. Una frase suelta puede ser un falso positivo: se rotula heurística.
export function detectCta(segments, durationSec) {
  for (const s of segments) {
    const t = norm(s.text);
    const hit = CTA_RULES.find(([, re]) => re.test(t));
    if (hit) {
      const rel = durationSec > 0 ? s.start / durationSec : null;
      return { found: true, type: hit[0], atSec: round1(s.start), position: rel === null ? null : rel < 0.33 ? 'inicio' : rel < 0.8 ? 'medio' : 'cierre', text: s.text.slice(0, 160), basis: 'heuristica' };
    }
  }
  return { found: false, type: null, atSec: null, position: null, text: null, basis: 'heuristica' };
}

// Une todo en un registro. Sin duración no hay ritmo de cortes; sin subtítulos no hay gancho de texto, habla ni llamado a la acción.
export function breakdown({ id, platform, postId, durationSec, segments = [], cuts = null, scenes = null, hookSeconds = 3, analyzedAt }) {
  const limits = [];
  const dur = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : null;
  const out = { id, platform, postId, analyzedAt, durationSec: dur, source: { captions: segments.length > 0, scenes: scenes ?? (cuts ? 'manual' : null) }, limits };
  if (!dur) limits.push('sin duración: no se calcula ritmo de cortes ni posición del llamado a la acción');
  if (!segments.length) limits.push('sin subtítulos: no hay gancho de texto, ritmo de habla ni llamado a la acción; no se hace reconocimiento de voz');
  const hookSegs = segments.filter((s) => s.start < hookSeconds);
  const hookText = hookSegs.map((s) => s.text).join(' ').slice(0, 200);
  out.hook = hookText ? { seconds: hookSeconds, text: hookText, type: classifyHook(hookText), basis: 'heuristica' } : { seconds: hookSeconds, text: null, type: null, basis: null };
  if (dur && cuts) {
    const shots = [];
    let prev = 0;
    for (const c of [...cuts, dur]) { if (c > prev && c <= dur) { shots.push(c - prev); prev = c; } }
    out.cuts = { count: cuts.length, perMinute: round1((cuts.length / dur) * 60), avgShotSec: shots.length ? round1(shots.reduce((a, b) => a + b, 0) / shots.length) : null, medianShotSec: shots.length ? round1(median(shots)) : null, firstCutSec: cuts.length ? round1(cuts[0]) : null, basis: scenes === 'ffmpeg' ? 'ffmpeg' : 'manual' };
  } else {
    out.cuts = null;
    if (dur && !cuts) limits.push('sin lista de cortes: no se mide edición (requiere ffmpeg o una lista anotada)');
  }
  if (segments.length && dur) {
    const words = segments.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);
    const spoken = segments.reduce((n, s) => n + (s.end - s.start), 0);
    out.speech = { words, wordsPerSec: round1(words / dur), coveragePct: round1(Math.min(100, (spoken / dur) * 100)) };
  } else out.speech = null;
  out.cta = segments.length ? detectCta(segments, dur ?? 0) : { found: false, type: null, atSec: null, position: null, text: null, basis: null };
  if (!segments.length) limits.push('llamado a la acción en pantalla o en la descripción no se detecta');
  return out;
}

// Biblioteca de patrones: cruza los análisis con la puntuación de cada pieza propia. Un grupo con menos de 3 piezas no concluye.
export function patternLibrary(breakdowns, scores) {
  const byId = new Map(scores.map((s) => [s.postId, s]));
  const rows = breakdowns.map((b) => ({ b, s: byId.get(b.id) })).filter((x) => x.s && x.s.score !== null && x.s.confidence >= 0.3);
  const bandOf = (b) => (b.cuts ? (b.cuts.perMinute < 12 ? 'lento (menos de 12 por minuto)' : b.cuts.perMinute < 30 ? 'medio (12 a 29)' : 'rápido (30 o más)') : null);
  const dims = {
    tipo_de_gancho: (b) => b.hook?.type ?? null,
    llamado_a_la_accion: (b) => (b.source.captions ? (b.cta.found ? b.cta.type : 'sin llamado') : null),
    posicion_del_llamado: (b) => b.cta?.position ?? null,
    ritmo_de_cortes: bandOf,
  };
  const out = { analizadas: breakdowns.length, conPuntuacion: rows.length };
  for (const [name, fn] of Object.entries(dims)) {
    const groups = new Map();
    for (const { b, s } of rows) {
      const k = fn(b);
      if (!k) continue;
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(s.score);
    }
    out[name] = [...groups.entries()].map(([grupo, xs]) => ({ grupo, piezas: xs.length, medianaPuntuacion: round1(median(xs)), alcanza: xs.length >= 3 })).sort((a, c) => c.medianaPuntuacion - a.medianaPuntuacion);
  }
  out.aviso = 'son correlaciones sobre pocas piezas, con reglas heurísticas para el gancho y el llamado a la acción; no son causas';
  return out;
}
