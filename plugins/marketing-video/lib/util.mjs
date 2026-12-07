// Utilidades comunes de marketing-video. Sin dependencias. ffmpeg y ffprobe solo operan sobre archivos locales.
import { existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const REMOTE = /^(?:[a-z][a-z0-9+.-]+:\/\/|(?:https?|ftp|rtmp|rtsp|concat|subfile|pipe|tcp|udp|data|lavfi|fd):)/i;

// Acepta solo rutas a archivos locales existentes: nada de URL, protocolos de ffmpeg ni opciones disfrazadas.
export function safeLocalFile(p) {
  if (typeof p !== 'string' || !p.trim()) throw new Error('ruta vacía');
  if (REMOTE.test(p)) throw new Error(`solo archivos locales (recibido: ${p.slice(0, 40)})`);
  if (p.startsWith('-')) throw new Error('la ruta no puede empezar con "-"');
  if (!existsSync(p) || !statSync(p).isFile()) throw new Error(`no existe el archivo: ${p}`);
  return p;
}

export const round = (n, d = 3) => Math.round(n * 10 ** d) / 10 ** d;

export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...opts });
  if (r.error) throw new Error(r.error.code === 'ENOENT' ? `${cmd} no está instalado o no está en el PATH` : r.error.message);
  return r;
}

export function hasBinary(cmd) {
  const r = spawnSync(cmd, ['-version'], { encoding: 'utf8' });
  return !r.error && r.status === 0;
}
