#!/usr/bin/env node
// Ejecuta todas las verificaciones del repositorio y resume el resultado.
// Obligatorias: check-skills, check-consistency, pruebas. Opcionales (se omiten, y se dice, si falta la herramienta): claude plugin validate, gitleaks.
// Uso: node scripts/verify-all.mjs [--require-optional]
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const strict = process.argv.includes('--require-optional');
const win = process.platform === 'win32';
const run = (cmd, args) => spawnSync(cmd, args, { cwd: repo, encoding: 'utf8', shell: win && cmd !== 'node', timeout: 600000 });
const has = (cmd) => {
  const r = spawnSync(cmd, ['--version'], { encoding: 'utf8', shell: win });
  return r.status === 0;
};

const results = [];
function step(name, cmd, args, { optional = false, tool } = {}) {
  if (optional && tool && !has(tool)) {
    results.push({ name, status: strict ? 'FALTA' : 'OMITIDO', detail: `${tool} no está instalado` });
    return;
  }
  const r = run(cmd, args);
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`.trim().split(/\r?\n/).slice(-3).join(' | ');
  results.push({ name, status: r.status === 0 ? 'OK' : 'FALLA', detail: out.slice(0, 220) });
}

step('check-skills', 'node', ['scripts/check-skills.mjs']);
step('check-consistency', 'node', ['scripts/check-consistency.mjs']);
step('check-public', 'node', ['scripts/check-public.mjs']);
step('pruebas', 'node', ['--test', 'plugins/*/tests/*.test.mjs', 'scripts/tests/*.test.mjs']);
step('validate marketplace', 'claude', ['plugin', 'validate', '--strict', '.'], { optional: true, tool: 'claude' });
for (const p of readdirSync(join(repo, 'plugins')).filter((d) => existsSync(join(repo, 'plugins', d, '.claude-plugin', 'plugin.json')))) step(`validate ${p}`, 'claude', ['plugin', 'validate', '--strict', `plugins/${p}`], { optional: true, tool: 'claude' });
step('gitleaks', 'gitleaks', ['detect', '--no-banner', '--redact', ...(existsSync(join(repo, '.git')) ? [] : ['--no-git'])], { optional: true, tool: 'gitleaks' });

for (const r of results) console.log(`${r.status.padEnd(8)} ${r.name}${r.status === 'OK' ? '' : ` — ${r.detail}`}`);
const bad = results.filter((r) => r.status === 'FALLA' || r.status === 'FALTA');
console.log(bad.length ? `\n${bad.length} verificación(es) fallida(s)` : `\nTodo en verde (${results.filter((r) => r.status === 'OMITIDO').length} omitida(s))`);
process.exit(bad.length ? 1 : 0);
