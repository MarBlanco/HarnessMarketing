// Transcripción local y gratuita con whisper.cpp (MIT), que NO se incluye ni se instala aquí: la persona lo instala si quiere.
// Si no está, el flujo sigue con guion escrito (captions from-script) o un SRT que la persona aporte.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from './util.mjs';
import { probe } from './catalog.mjs';
import { parseSrt } from './captions.mjs';

export function findWhisper(env = process.env) {
  const cands = [env.WHISPER_CPP_BIN, 'whisper-cli', 'whisper-cpp'].filter(Boolean);
  for (const c of cands) {
    const r = spawnSync(c, ['--help'], { encoding: 'utf8' });
    if (!r.error && /whisper/i.test(`${r.stdout}${r.stderr}`)) return c;
  }
  return null;
}

// Extrae el audio a WAV 16 kHz mono (lo que whisper.cpp espera) y lo transcribe. Requiere el modelo (.bin) que la persona descargó.
export function transcribe(videoPath, { model = process.env.WHISPER_MODEL, lang = 'auto', bin = findWhisper() } = {}) {
  const p = probe(videoPath).path;
  if (!bin) throw new Error('whisper.cpp no está instalado (opcional, gratis, licencia MIT). Alternativas: pasar un .srt propio o escribir el guion y usar captions from-script.');
  if (!model || !existsSync(model)) throw new Error('falta el modelo: definí WHISPER_MODEL con la ruta a un archivo ggml-*.bin descargado por vos');
  const dir = mkdtempSync(join(tmpdir(), 'mv-'));
  const wav = join(dir, 'audio.wav');
  const x = run('ffmpeg', ['-hide_banner', '-y', '-protocol_whitelist', 'file', '-i', p, '-vn', '-ac', '1', '-ar', '16000', wav]);
  if (x.status !== 0) throw new Error('ffmpeg no pudo extraer el audio');
  const base = join(dir, 'out');
  const w = run(bin, ['-m', model, '-f', wav, '-l', lang, '-osrt', '-of', base]);
  if (w.status !== 0) throw new Error(`whisper falló: ${(w.stderr || w.stdout).trim().split('\n').pop()}`);
  return parseSrt(readFileSync(`${base}.srt`, 'utf8'));
}
