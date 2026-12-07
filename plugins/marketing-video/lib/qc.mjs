// Control de calidad del video terminado: mediciones objetivas con ffmpeg + reglas sobre el formato.
// No reemplaza ver el video completo ni la revisión humana: detecta lo medible (volumen, negros, congelados, formato).
import { safeLocalFile, run, round } from './util.mjs';
import { probe } from './catalog.mjs';
import { getProfile } from './profiles.mjs';

export function parseLoudnorm(stderr) {
  const m = String(stderr).match(/\{[^{}]*"input_i"[^{}]*\}/);
  if (!m) return null;
  try {
    const j = JSON.parse(m[0]);
    return { integrated: Number(j.input_i), truePeak: Number(j.input_tp), range: Number(j.input_lra) };
  } catch { return null; }
}

export function parseIntervals(stderr, startKey, endKey) {
  const out = [];
  let s = null;
  for (const line of String(stderr).split(/\r?\n/)) {
    const a = line.match(new RegExp(`${startKey}:\\s*([\\d.]+)`));
    if (a) s = Number(a[1]);
    const b = line.match(new RegExp(`${endKey}:\\s*([\\d.]+)`));
    if (b && s !== null) { out.push({ start: round(s), end: round(Number(b[1])) }); s = null; }
  }
  return out;
}

export function qcVideo(path, { platform = 'reels', target = -14 } = {}) {
  const p = safeLocalFile(path);
  const info = probe(p);
  const prof = getProfile(platform);
  const issues = [];
  const add = (level, msg) => issues.push({ level, msg });
  if (info.kind !== 'video') add('error', 'el archivo no tiene video');
  if (info.width !== prof.width || info.height !== prof.height) add('warn', `resolución ${info.width}x${info.height}; el perfil ${platform} usa ${prof.width}x${prof.height}`);
  if (info.videoCodec && info.videoCodec !== 'h264') add('warn', `códec ${info.videoCodec}; H.264 es el recomendado por TikTok (otras plataformas: verificar)`);
  if (!info.hasAudio) add('warn', 'sin pista de audio');
  if (prof.maxSeconds && info.duration > prof.maxSeconds) add('error', `dura ${info.duration} s; máximo ${prof.maxSeconds} s (${prof.verificado ? 'verificado' : 'no verificado'})`);

  const pass = (vf, af) => run('ffmpeg', ['-hide_banner', '-nostats', '-protocol_whitelist', 'file', '-i', p, ...(vf ? ['-vf', vf, '-an'] : ['-vn', '-af', af]), '-f', 'null', '-']).stderr;
  const black = parseIntervals(pass('blackdetect=d=0.3:pic_th=0.98'), 'black_start', 'black_end');
  const frozen = parseIntervals(pass('freezedetect=n=-60dB:d=1.5'), 'freeze_start', 'freeze_end');
  if (black.length) add('warn', `negros: ${black.map((b) => `${b.start}-${b.end} s`).join(', ')}`);
  if (frozen.length) add('warn', `imagen congelada: ${frozen.map((b) => `${b.start}-${b.end} s`).join(', ')} (puede ser intencional en fotos)`);
  let loud = null;
  if (info.hasAudio) {
    loud = parseLoudnorm(pass(null, `loudnorm=I=${target}:TP=-1.5:LRA=11:print_format=json`));
    if (loud) {
      if (Math.abs(loud.integrated - target) > 2) add('warn', `volumen ${loud.integrated} LUFS; objetivo ${target} (±2)`);
      if (loud.truePeak > -1) add('warn', `pico real ${loud.truePeak} dBTP: riesgo de distorsión al recomprimir`);
    }
    const sil = parseIntervals(pass(null, 'silencedetect=n=-45dB:d=2'), 'silence_start', 'silence_end');
    if (sil.length) add('warn', `silencios largos: ${sil.map((b) => `${b.start}-${b.end} s`).join(', ')}`);
  }
  return { info, loudness: loud, black, frozen, issues, ok: !issues.some((i) => i.level === 'error') };
}
