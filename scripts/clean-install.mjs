#!/usr/bin/env node
// Prueba de instalación limpia: copia los archivos versionados o por versionar, sin los ignorados por git a un directorio nuevo y corre las verificaciones allí.
// Detecta dependencias ocultas de archivos locales, de rutas absolutas o de datos de clientes ignorados por git.
// Uso: node scripts/clean-install.mjs [--keep]
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const keep = process.argv.includes('--keep');
const ls = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: repo, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (ls.status !== 0) {
  console.error('git ls-files falló: la prueba necesita un repositorio git');
  process.exit(2);
}
const files = ls.stdout.split('\0').filter(Boolean);
const dest = mkdtempSync(join(tmpdir(), 'mh-clean-'));
for (const f of files) {
  mkdirSync(dirname(join(dest, f)), { recursive: true });
  copyFileSync(join(repo, f), join(dest, f));
}
console.log(`Copiados ${files.length} archivos versionados a ${dest}`);
const r = spawnSync('node', ['scripts/verify-all.mjs'], { cwd: dest, stdio: 'inherit' });
if (!keep) rmSync(dest, { recursive: true, force: true });
process.exit(r.status ?? 1);
