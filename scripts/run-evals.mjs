#!/usr/bin/env node
// Corre los evals con un modelo real mediante `claude plugin eval` (documentación: https://code.claude.com/docs/en/plugin-evals.md, leída 2026-12-06).
// Genera los casos desde evals/cases.json, exige sesión iniciada y un tope de costo, y escribe un resumen en evals/results/.
// Uso: node scripts/run-evals.mjs --max-cost-usd 5 [--case <glob>] [--runs 2] [--ablation with-without|none] [--model <m>] [--judge-model <m>]
// Costo: cada corrida usa tu propia cuenta. Sin sesión iniciada (`claude auth login`) el script se detiene sin ejecutar nada.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate } from './gen-plugin-evals.mjs';

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const win = process.platform === 'win32';
const argv = process.argv.slice(2);
const opt = (n, d) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] : d);

export function summarize(r) {
  const rows = r.cases.map((c) => ({ caso: c.name, score: c.aggregates?.score ?? 0, delta: c.aggregates?.delta ?? null, error: (c.arms?.with ?? []).map((x) => x.error).find(Boolean) ?? null }));
  const failed = rows.filter((x) => x.score < 1);
  const lines = [`# Resultados de evals con modelo real`, '', `- Casos: ${r.aggregates?.casesTotal ?? rows.length}; aprobados: ${r.aggregates?.casesPassed ?? 0}; puntuación global: ${r.aggregates?.overallScore ?? 0}`, `- Costo: ${r.costUsd ?? 'n/d'} USD; parcial: ${r.partial ? `sí (${r.partialReason})` : 'no'}`, '', '| Caso | Puntuación | Δ vs. sin plugin | Error |', '|---|---|---|---|', ...rows.map((x) => `| ${x.caso} | ${x.score} | ${x.delta ?? '—'} | ${x.error ?? ''} |`), '', failed.length ? `Casos por debajo de 1,0: ${failed.length}` : 'Todos los casos en 1,0'];
  return { rows, failed, markdown: `${lines.join('\n')}\n` };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!opt('--max-cost-usd')) {
    console.error('Falta --max-cost-usd: los evals consumen tu cuenta y exigen un tope de costo.');
    process.exit(2);
  }
  const auth = spawnSync('claude', ['auth', 'status'], { encoding: 'utf8', shell: win });
  let logged = false;
  try { logged = JSON.parse(auth.stdout).loggedIn === true; } catch { /* sin sesión */ }
  if (!logged) {
    console.error('Claude Code no tiene sesión iniciada en esta terminal. Ejecutá `claude auth login` y volvé a correr. No se ejecutó ningún caso.');
    process.exit(3);
  }
  console.log(JSON.stringify(generate({ runs: Number(opt('--runs', 2)) })));
  // Ruta relativa al repositorio: con shell en Windows una ruta absoluta con espacios se parte en varios argumentos.
  const rel = `plugins/evals/results/run-${Date.now()}.json`;
  const out = join(repo, rel);
  mkdirSync(dirname(out), { recursive: true });
  const args = ['plugin', 'eval', 'plugins', '--trust-plugin', '--no-publish', '--max-cost-usd', opt('--max-cost-usd'), '--ablation', opt('--ablation', 'with-without'), '-j', opt('-j', '4'), '--json', rel];
  for (const f of ['--case', '--model', '--judge-model', '--runs']) if (opt(f)) args.push(f, opt(f));
  const r = spawnSync('claude', args, { cwd: repo, stdio: 'inherit', shell: win });
  const s = summarize(JSON.parse(readFileSync(out, 'utf8')));
  const md = join(repo, 'evals', 'results', `${new Date().toISOString().slice(0, 10)}.md`);
  mkdirSync(dirname(md), { recursive: true });
  writeFileSync(md, s.markdown);
  console.log(`Resumen: ${md}`);
  process.exit(r.status ?? 1);
}
