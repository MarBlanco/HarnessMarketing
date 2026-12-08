#!/usr/bin/env node
// Higiene del repositorio público: nada privado, nada de clientes reales, nada de credenciales versionadas.
//   1. Los archivos propios no nombran proyectos privados ni clientes reales (lo incorporado de terceros se valida por hash en check-consistency).
//   2. En tenants/ solo se versionan _schema/ y examples/, y cada ejemplo declara "example": true.
//   3. No se versionan archivos con nombre de credencial (.env, claves, tokens, client_secret, credentials).
// Uso: node scripts/check-public.mjs   (con git, mira los archivos versionados; sin git, recorre el árbol)
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
// Las palabras se arman por partes para que este archivo y su prueba no se detecten a sí mismos.
export const FORBIDDEN = new RegExp([['sentry', 'cm'], ['sentri', 'cm'], ['solis', 'tica'], ['solís', 'tica'], ['regal', 'arte']].map((p) => p.join('')).join('|'), 'i');
const SECRET_NAME = /(^|\/)(\.env(\..*)?|.*\.(pem|key)|client_secret.*\.json|.*credentials.*\.json|tokens.*\.json)$/i;
const SELF = new Set(['scripts/check-public.mjs', 'scripts/tests/check-public.test.mjs']);

export function listFiles(repo) {
  const g = spawnSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: repo, encoding: 'utf8' });
  if (g.status === 0 && g.stdout.trim()) return g.stdout.split(/\r?\n/).filter(Boolean);
  const out = [];
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      if (['.git', 'node_modules'].includes(n)) continue;
      const p = join(d, n);
      if (statSync(p).isDirectory()) walk(p);
      else out.push(relative(repo, p).split(sep).join('/'));
    }
  };
  walk(repo);
  return out;
}

export function checkPublic(repo, files = listFiles(repo)) {
  const errors = [];
  const manifestPath = join(repo, 'third-party.manifest.json');
  const vendored = new Set(existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')).items.flatMap((i) => i.files.map((f) => f.path)) : []);
  for (const f of files) {
    if (SECRET_NAME.test(f) && !/\.env\.example$/.test(f)) errors.push(`${f}: nombre de credencial versionado`);
    if (f.startsWith('tenants/') && !/^tenants\/(_schema|examples)\//.test(f)) errors.push(`${f}: solo se versionan tenants/_schema y tenants/examples`);
    if (/^tenants\/examples\/.+\.json$/.test(f)) {
      try { if (JSON.parse(readFileSync(join(repo, f), 'utf8')).example !== true) errors.push(`${f}: un ejemplo debe declarar "example": true`); } catch { errors.push(`${f}: JSON inválido`); }
    }
    if (vendored.has(f) || SELF.has(f) || !existsSync(join(repo, f)) || !statSync(join(repo, f)).isFile()) continue;
    if (/\.(png|jpe?g|gif|webp|ico|pdf|zip|woff2?|mp4|mov)$/i.test(f)) continue;
    const text = readFileSync(join(repo, f), 'utf8');
    const m = text.match(FORBIDDEN);
    if (m) errors.push(`${f}: nombra «${m[0]}» (proyecto privado o cliente real)`);
  }
  return errors;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  const errors = checkPublic(resolve(here, '..'));
  if (errors.length) { console.error(errors.join('\n')); console.error(`\n${errors.length} problema(s) de higiene pública`); process.exit(1); }
  console.log('Higiene pública: sin referencias privadas, sin datos de clientes, sin credenciales versionadas');
}
