// Locución local y gratuita con las voces que ya trae Windows (System.Speech / SAPI). No descarga ni instala nada,
// no usa red y no se redistribuye ninguna voz. Es una voz sintética: se rotula como tal al publicar (ver publish-check).
// El texto, la voz y la salida viajan por variables de entorno, nunca dentro del comando de PowerShell.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const MAX_CHARS = 4000;
const PS = [
  'Add-Type -AssemblyName System.Speech',
  '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
  'if ($env:VOICE_LIST -eq "1") { $s.GetInstalledVoices() | ForEach-Object { $i = $_.VoiceInfo; "{0}|{1}|{2}" -f $i.Name, $i.Culture, $i.Gender }; exit 0 }',
  'if ($env:VOICE_NAME) { $s.SelectVoice($env:VOICE_NAME) }',
  '$s.Rate = [int]$env:VOICE_RATE',
  '$s.SetOutputToWaveFile($env:VOICE_OUT)',
  '$s.Speak($env:VOICE_TEXT)',
  '$s.Dispose()',
].join('; ');

function ps(env) {
  if (process.platform !== 'win32') throw new Error('la locución local usa las voces de Windows (SAPI); en otro sistema generá la locución con una herramienta propia y pasala como audio.voiceover.src');
  const r = spawnSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', PS], { encoding: 'utf8', env: { ...process.env, ...env } });
  if (r.error) throw new Error(`no pude ejecutar PowerShell: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`falló la síntesis de voz: ${(r.stderr || r.stdout || '').trim().split('\n')[0]}`);
  return r.stdout;
}

export function listVoices() {
  return ps({ VOICE_LIST: '1' }).split(/\r?\n/).filter(Boolean).map((l) => { const [name, culture, gender] = l.split('|'); return { name, culture, gender }; });
}

export function validateVoiceOptions({ text, rate = 0, voice } = {}) {
  const errors = [];
  if (typeof text !== 'string' || !text.trim()) errors.push('falta el texto de la locución');
  else if (text.length > MAX_CHARS) errors.push(`el texto pasa de ${MAX_CHARS} caracteres: dividilo en partes`);
  if (!Number.isInteger(rate) || rate < -10 || rate > 10) errors.push('rate debe ser un entero entre -10 (lento) y 10 (rápido)');
  if (voice !== undefined && (typeof voice !== 'string' || !voice.trim() || voice.length > 80)) errors.push('voice debe ser el nombre de una voz instalada');
  return errors;
}

// Sintetiza `text` a un WAV. Devuelve la ruta absoluta. Lanza si la voz pedida no está instalada.
export function synthesize(text, out, { voice, rate = 0 } = {}) {
  const errs = validateVoiceOptions({ text, rate, voice });
  if (errs.length) throw new Error(errs.join('; '));
  if (voice) {
    const names = listVoices().map((v) => v.name);
    if (!names.includes(voice)) throw new Error(`la voz «${voice}» no está instalada (hay: ${names.join(', ') || 'ninguna'})`);
  }
  const file = resolve(out);
  mkdirSync(dirname(file), { recursive: true });
  ps({ VOICE_TEXT: text, VOICE_OUT: file, VOICE_RATE: String(rate), ...(voice ? { VOICE_NAME: voice } : {}) });
  return file;
}

// Tramos con voz de un WAV (en segundos, desde el inicio del archivo), con ffmpeg silencedetect. Sirven para bajar la música
// solo mientras habla la locución, sin sidechain (un sidechain sobre la mezcla trabó el grafo de ffmpeg).
export function speechRanges(file, { noise = -35, minSilence = 0.25 } = {}) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', resolve(file), '-af', `silencedetect=n=${noise}dB:d=${minSilence}`, '-f', 'null', '-'], { encoding: 'utf8' });
  if (r.error) throw new Error('ffmpeg no está instalado');
  const err = r.stderr || '';
  const dm = err.match(/Duration: (\d+):(\d+):(\d+\.\d+)/);
  if (!dm) throw new Error('no pude leer la duración del audio');
  const total = Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]);
  const sil = [];
  let open = null;
  for (const m of err.matchAll(/silence_(start|end): (-?[\d.]+)/g)) {
    if (m[1] === 'start') open = Math.max(0, Number(m[2]));
    else if (open !== null) { sil.push([open, Number(m[2])]); open = null; }
  }
  if (open !== null) sil.push([open, total]);
  const out = [];
  let cur = 0;
  for (const [s, e] of sil) { if (s - cur > 0.05) out.push([round2(cur), round2(s)]); cur = e; }
  if (total - cur > 0.05) out.push([round2(cur), round2(total)]);
  return out.slice(0, 40);
}
const round2 = (x) => Math.round(x * 100) / 100;
